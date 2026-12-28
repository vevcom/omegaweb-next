import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma/client'
import { stripe } from '@/lib/stripe'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerMovementOperations } from '@/services/ledger/movements/operations'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import { userOperations } from '@/services/users/operations'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { SessionMaybeUser } from '@/auth/session/Session'

const dayMs = 24 * 60 * 60 * 1000

let paymentIntentCount = 0

/**
 * Replaces the Stripe calls a STRIPE payment attempt makes, so no test reaches Stripe. Each
 * intent gets its own id, since the id is unique across the stored payments.
 */
function mockStripe() {
    jest.spyOn(stripe.paymentIntents, 'create').mockImplementation(() => {
        paymentIntentCount += 1
        return Promise.resolve({
            id: `pi_test_${paymentIntentCount}`,
            client_secret: `pi_test_${paymentIntentCount}_secret`,
        } as never)
    })
    jest.spyOn(stripe.paymentIntents, 'cancel').mockResolvedValue({} as never)
}

async function createReservation(start: Date) {
    return prisma.booking.create({
        data: {
            type: 'CABIN',
            start,
            end: new Date(start.getTime() + 2 * dayMs),
            numberOfMembers: 1,
            numberOfNonMembers: 0,
            totalPrice: 100_00,
            secret: `secret-${start.getTime()}`,
            transactionTimeout: new Date(Date.now() + 10 * 60 * 1000),
            guestUser: {
                create: {
                    firstname: 'Gjest',
                    lastname: 'Gjestesen',
                    email: 'gjest@example.com',
                    mobile: '12345678',
                },
            },
        },
    })
}

function createPayment(booking: { id: number, secret: string }) {
    return cabinBookingOperations.createPayment.internalCall({
        params: { bookingId: booking.id, secret: booking.secret },
        data: { provider: 'STRIPE' },
    })
}

function releaseReservation(booking: { id: number, secret: string }) {
    return cabinBookingOperations.releaseReservation.internalCall({
        params: { bookingId: booking.id, secret: booking.secret },
    })
}

/** Asked as a visitor who holds the secret. */
function readPaymentDeadline(booking: { id: number, secret: string }) {
    return cabinBookingOperations.readPaymentDeadline({
        params: { bookingId: booking.id, secret: booking.secret },
        session: Session.empty(),
    })
}

/** The error an operation is refused with. */
function refusal(message: string) {
    return { errorCode: 'BAD PARAMETERS', errors: [{ message: expect.stringContaining(message) }] }
}

/** The refusal of a caller who names another as the one paying, which the authorizer of the caller gives. */
function callerRefusal(errorCode: 'UNAUTHENTICATED' | 'UNAUTHORIZED') {
    return { errorCode, errors: [{ message: expect.stringContaining('Du har ikke tilgang til denne ressursen') }] }
}

function createUser(username: string) {
    return userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Hytte',
            lastname: 'Betaler',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
}

async function readBookingState(bookingId: number) {
    const booking = await prisma.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { ledgerTransactions: true },
    })
    return {
        canceled: booking.canceled !== null,
        liveAttempts: booking.ledgerTransactions.filter(
            transaction => transaction.state === 'PENDING' || transaction.state === 'SUCCEEDED'
        ).length,
    }
}

describe('cabin booking payment and release', () => {
    beforeAll(async () => {
        await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: 'Hyttekonto', special: 'CABIN' } })
    })

    beforeEach(() => {
        mockStripe()
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    test('releasing a reservation cancels its pending payment attempt', async () => {
        const booking = await createReservation(new Date('2030-01-10'))
        await createPayment(booking)

        await releaseReservation(booking)

        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: true, liveAttempts: 0 })
    })

    test('a payment attempt after a release creates nothing', async () => {
        const booking = await createReservation(new Date('2030-02-10'))
        await releaseReservation(booking)

        await expect(createPayment(booking)).rejects.toMatchObject(refusal('kansellert'))

        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: true, liveAttempts: 0 })
    })

    test('a payment attempt and a release at the same time always end released', async () => {
        const booking = await createReservation(new Date('2030-03-10'))

        // Whichever locks the booking first, the release cancels the reservation and any attempt.
        const [, release] = await Promise.allSettled([createPayment(booking), releaseReservation(booking)])

        expect(release.status).toBe('fulfilled')
        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: true, liveAttempts: 0 })
    })

    test('a reservation waits for payment until it is paid for, released or has run out', async () => {
        const [unpaid, underWay, paid, released, runOut] = await Promise.all(
            [10, 13, 16, 19, 22].map(date => createReservation(new Date(Date.UTC(2031, 1, date))))
        )
        await createPayment(underWay)
        await createPayment(paid)
        await prisma.ledgerTransaction.updateMany({ where: { bookingId: paid.id }, data: { state: 'SUCCEEDED' } })
        await releaseReservation(released)
        await prisma.booking.update({ where: { id: runOut.id }, data: { transactionTimeout: new Date(Date.now() - 1) } })

        const heldUntil = (await prisma.booking.findUniqueOrThrow({ where: { id: underWay.id } })).transactionTimeout
        expect(await Promise.all([unpaid, underWay, paid, released, runOut].map(readPaymentDeadline)))
            .toEqual([unpaid.transactionTimeout, heldUntil, null, null, null])
    })

    test('one holding another booking\'s secret is not told whether it waits', async () => {
        const booking = await createReservation(new Date('2031-03-10'))
        const other = await createReservation(new Date('2031-03-20'))

        await expect(cabinBookingOperations.readPaymentDeadline({
            params: { bookingId: booking.id, secret: other.secret },
            session: Session.empty(),
        })).rejects.toMatchObject(holderRefusal('UNAUTHENTICATED'))
        expect(await readPaymentDeadline(booking)).toEqual(booking.transactionTimeout)
    })

    test('a visitor reads how the payment of a booking went by its secret, and by no other', async () => {
        const booking = await createReservation(new Date('2031-04-10'))
        const other = await createReservation(new Date('2031-04-20'))
        const { payment } = await createPayment(booking)
        await createPayment(other)
        if (!payment) throw new Error('No payment was made.')
        const passerby = await createUser('cabinpasserby')
        const visitor = Session.empty()
        const signedIn = Session.fromJsObject({ user: passerby, permissions: ['LEDGER_USE'], memberships: [] })
        const readState = (session: SessionMaybeUser, bookingSecret?: string) =>
            ledgerTransactionOperations.readStateByPayment({ params: { paymentId: payment.id, bookingSecret }, session })

        await expect(readState(visitor, booking.secret)).resolves.toBe('PENDING')
        await prisma.ledgerTransaction.updateMany({ where: { bookingId: booking.id }, data: { state: 'FAILED' } })
        await expect(readState(visitor, booking.secret)).resolves.toBe('FAILED')

        await expect(readState(visitor, other.secret)).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        await expect(readState(visitor)).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        await expect(readState(signedIn, other.secret)).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        await expect(readState(signedIn)).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
    })

    test('no secret opens the payment of what is no booking', async () => {
        const user = await createUser('cabinnobooking')
        const account = await ledgerAccountOperations.read.internalCall({ params: { userId: user.id } })
        const { payment } = await ledgerMovementOperations.createDeposit.internalCall({
            params: { ledgerAccountId: account.id },
            data: { provider: 'STRIPE', funds: 100_00 },
        })
        if (!payment) throw new Error('No payment was made.')
        const booking = await createReservation(new Date('2031-05-10'))
        const readState = (bookingSecret: string) => ledgerTransactionOperations.readStateByPayment({
            params: { paymentId: payment.id, bookingSecret },
            session: Session.empty(),
        })

        await expect(readState(booking.secret)).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        await expect(readState('')).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
    })

    test('a second payment attempt is refused while one is pending', async () => {
        const booking = await createReservation(new Date('2030-05-10'))
        await createPayment(booking)

        await expect(createPayment(booking)).rejects.toMatchObject(refusal('allerede en betaling under behandling'))

        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: false, liveAttempts: 1 })
    })

    test('a release that loses to a payment success leaves the booking', async () => {
        const booking = await createReservation(new Date('2030-06-10'))
        await createPayment(booking)
        // Stands in for advance() committing the success while the release cancels the attempt.
        jest.spyOn(stripe.paymentIntents, 'cancel').mockImplementation(async () => {
            await prisma.ledgerTransaction.updateMany({ where: { bookingId: booking.id }, data: { state: 'SUCCEEDED' } })
            return {} as never
        })

        await expect(releaseReservation(booking)).rejects.toMatchObject(refusal('ventende'))

        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: false, liveAttempts: 1 })
    })

    test('reading a transaction never exposes its booking\'s secret', async () => {
        const booking = await createReservation(new Date('2030-04-10'))
        await createPayment(booking)

        const transaction = await prisma.ledgerTransaction.findFirstOrThrow({ where: { bookingId: booking.id } })
        const read = await ledgerTransactionOperations.read.internalCall({ params: { id: transaction.id } })

        expect(read.booking).not.toHaveProperty('secret')
        expect(read.booking).not.toHaveProperty('notes')
        expect(read.booking).not.toHaveProperty('tenantNotes')
        expect(read.booking).toMatchObject({ numberOfMembers: 1, numberOfNonMembers: 0, totalPrice: 100_00 })
    })

    test('the one paying for a booking is the session\'s user, or no one for a visitor', async () => {
        const booking = await createReservation(new Date('2030-07-10'))
        const payer = await createUser('cabinpayer')
        const other = await createUser('cabinpayerother')
        const visitor = Session.fromJsObject({ user: null, permissions: ['LEDGER_USE'], memberships: [] })
        const signedIn = Session.fromJsObject({ user: payer, permissions: ['LEDGER_USE'], memberships: [] })
        const pay = (session: typeof visitor, paidById?: number) => cabinBookingOperations.createPayment({
            params: { bookingId: booking.id, secret: booking.secret, paidById },
            data: { provider: 'STRIPE' },
            session,
        })

        await expect(pay(visitor, payer.id)).rejects.toMatchObject(callerRefusal('UNAUTHENTICATED'))
        await expect(pay(signedIn, other.id)).rejects.toMatchObject(callerRefusal('UNAUTHORIZED'))
        await expect(pay(signedIn)).rejects.toMatchObject(callerRefusal('UNAUTHORIZED'))

        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: false, liveAttempts: 0 })
    })

    test('one holding another booking\'s secret may neither pay for nor release it', async () => {
        const booking = await createReservation(new Date('2030-08-10'))
        const other = await createReservation(new Date('2030-08-20'))
        const user = await createUser('cabinothersecret')
        const visitor = Session.fromJsObject({ user: null, permissions: ['LEDGER_USE'], memberships: [] })
        const signedIn = Session.fromJsObject({ user, permissions: ['LEDGER_USE'], memberships: [] })

        await expect(payWithoutMethod(visitor, booking.id, other.secret))
            .rejects.toMatchObject(holderRefusal('UNAUTHENTICATED'))
        await expect(payWithoutMethod(signedIn, booking.id, other.secret, user.id))
            .rejects.toMatchObject(holderRefusal('UNAUTHORIZED'))
        await expect(releaseAs(visitor, booking.id, other.secret)).rejects.toMatchObject(holderRefusal('UNAUTHENTICATED'))
        await expect(releaseAs(signedIn, booking.id, other.secret)).rejects.toMatchObject(holderRefusal('UNAUTHORIZED'))

        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: false, liveAttempts: 0 })
    })

    test('a cabin admin may pay for any reservation, and release only one they hold', async () => {
        const booking = await createReservation(new Date('2030-09-10'))
        const admin = await createUser('cabinadminpays')
        const session = Session.fromJsObject({ user: admin, permissions: ['LEDGER_USE', 'CABIN_ADMIN'], memberships: [] })

        // Refused for want of a way to pay, which is checked only once the authorizer has let the caller through.
        await expect(payWithoutMethod(session, booking.id, 'not-the-secret', admin.id))
            .rejects.toMatchObject(refusal('Betalingsmetode må oppgis'))
        await expect(releaseAs(session, booking.id, 'not-the-secret')).rejects.toMatchObject(holderRefusal('UNAUTHORIZED'))

        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: false, liveAttempts: 0 })
    })

    test('the user who booked may pay for and release their reservation without its secret', async () => {
        const user = await createUser('cabinbooker')
        const booking = await createUserReservation(new Date('2030-10-10'), user.id)
        const session = Session.fromJsObject({ user, permissions: ['LEDGER_USE'], memberships: [] })

        await expect(payWithoutMethod(session, booking.id, 'not-the-secret', user.id))
            .rejects.toMatchObject(refusal('Betalingsmetode må oppgis'))
        await releaseAs(session, booking.id, 'not-the-secret')

        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: true, liveAttempts: 0 })
    })

    test('the user who booked may not record a manual payment without LEDGER_ADMIN', async () => {
        const user = await createUser('cabinbyhand')
        const booking = await createUserReservation(new Date('2030-11-10'), user.id)

        await expect(cabinBookingOperations.createPayment({
            params: { bookingId: booking.id, secret: booking.secret, paidById: user.id },
            data: { provider: 'MANUAL' },
            session: Session.fromJsObject({ user, permissions: ['LEDGER_USE'], memberships: [] }),
        })).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })

        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: false, liveAttempts: 0 })
    })

    test('the user who booked may not start a card payment without LEDGER_USE', async () => {
        const user = await createUser('cabinbycard')
        const booking = await createUserReservation(new Date('2030-12-10'), user.id)
        // The transaction asks for LEDGER_USE too, so it is taken out for the payment's own refusal to show.
        jest.spyOn(ledgerTransactionOperations, 'create').mockRejectedValue(new Error('The payment was let through'))

        await expect(cabinBookingOperations.createPayment({
            params: { bookingId: booking.id, secret: booking.secret, paidById: user.id },
            data: { provider: 'STRIPE' },
            session: Session.fromJsObject({ user, permissions: [], memberships: [] }),
        })).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
    })

    test('a cabin admin may not pay with the balance of the user who booked', async () => {
        const user = await createUser('cabinbalance')
        const admin = await createUser('cabinbalanceadmin')
        const booking = await createUserReservation(new Date('2031-01-10'), user.id)
        const account = await ledgerAccountOperations.read.internalCall({ params: { userId: user.id } })
        await ledgerMovementOperations.createDeposit.internalCall({
            params: { ledgerAccountId: account.id },
            data: { provider: 'MANUAL', funds: booking.totalPrice },
        })

        await expect(cabinBookingOperations.createPayment({
            params: {
                bookingId: booking.id,
                secret: booking.secret,
                paidById: admin.id,
                amountFromBalance: booking.totalPrice,
            },
            data: {},
            session: Session.fromJsObject({ user: admin, permissions: ['LEDGER_USE', 'CABIN_ADMIN'], memberships: [] }),
        })).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })

        await expect(readBookingState(booking.id)).resolves.toEqual({ canceled: false, liveAttempts: 0 })
    })
})

/** A payment that names no way to pay, so the authorizer is all it can pass: the body then refuses before it writes. */
function payWithoutMethod(session: SessionMaybeUser, bookingId: number, secret: string, paidById?: number) {
    return cabinBookingOperations.createPayment({ params: { bookingId, secret, paidById }, data: {}, session })
}

function releaseAs(session: SessionMaybeUser, bookingId: number, secret: string) {
    return cabinBookingOperations.releaseReservation({ params: { bookingId, secret }, session })
}

/** The refusal of one who neither holds the booking nor may pay for any. */
function holderRefusal(errorCode: 'UNAUTHENTICATED' | 'UNAUTHORIZED') {
    return { errorCode, errors: [{ message: expect.stringContaining('Du har ikke tilgang til denne bookingen') }] }
}

async function createUserReservation(start: Date, userId: number) {
    return prisma.booking.create({
        data: {
            type: 'CABIN',
            start,
            end: new Date(start.getTime() + 2 * dayMs),
            numberOfMembers: 1,
            numberOfNonMembers: 0,
            totalPrice: 100_00,
            secret: `secret-${start.getTime()}`,
            transactionTimeout: new Date(Date.now() + 10 * 60 * 1000),
            user: { connect: { id: userId } },
        },
    })
}

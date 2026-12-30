import { createTestUser } from 'tests/users'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma/client'
import { stripe } from '@/lib/stripe'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerMovementOperations } from '@/services/ledger/movements/operations'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import { cancelStaleLedgerTransactions } from '@/services/ledger/sweeper'
import { stalePendingTransactionMs } from '@/services/ledger/transactions/constants'
import { stripeWebhookCallback } from '@/services/ledger/payments/stripeWebhookCallback'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import Stripe from 'stripe'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

const dayMs = 24 * 60 * 60 * 1000

let paymentIntentCount = 0
/** The intents made at Stripe in the test that runs. */
const intentsCreated: string[] = []

/**
 * Replaces the Stripe calls a STRIPE payment attempt makes, so no test reaches Stripe. Each
 * intent gets its own id, since the id is unique across the stored payments.
 */
function mockStripe() {
    intentsCreated.length = 0
    jest.spyOn(stripe.paymentIntents, 'create').mockImplementation(() => {
        paymentIntentCount += 1
        intentsCreated.push(`pi_test_${paymentIntentCount}`)
        return Promise.resolve({
            id: `pi_test_${paymentIntentCount}`,
            client_secret: `pi_test_${paymentIntentCount}_secret`,
        } as never)
    })
    jest.spyOn(stripe.paymentIntents, 'cancel').mockResolvedValue({} as never)
    jest.spyOn(stripe.customers, 'create').mockResolvedValue({ id: 'cus_test' } as never)
    jest.spyOn(stripe.customers, 'retrieve').mockResolvedValue({ id: 'cus_test' } as never)
    jest.spyOn(stripe.customers, 'update').mockResolvedValue({ id: 'cus_test' } as never)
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
    return createTestUser(username, { firstname: 'Hytte', lastname: 'Betaler' })
}

/** The states of the booking's payment attempts, the first made first. */
async function readAttempts(bookingId: number) {
    const attempts = await prisma.ledgerTransaction.findMany({
        where: { bookingId },
        orderBy: { id: 'asc' },
        select: { state: true },
    })
    return attempts.map(({ state }) => state)
}

function intentOf({ payment }: Awaited<ReturnType<typeof createPayment>>) {
    if (!payment?.stripePayment?.paymentIntentId) throw new Error('The payment was not sent to Stripe.')
    return payment.stripePayment.paymentIntentId
}

const intentsCanceled = () => jest.mocked(stripe.paymentIntents.cancel).mock.calls.map(([intent]) => intent)

/** The booking has one attempt that is not over, and its intent is the only one at Stripe that can still be paid. */
async function expectOneLiveIntent(bookingId: number) {
    const live = await prisma.ledgerTransaction.findMany({
        where: { bookingId, state: { in: ['PENDING', 'SUCCEEDED'] } },
        select: { payment: { select: { stripePayment: { select: { paymentIntentId: true } } } } },
    })
    const canceled = intentsCanceled()
    expect(intentsCreated.filter(id => !canceled.includes(id)))
        .toEqual(live.map(({ payment }) => payment?.stripePayment?.paymentIntentId))
    expect(live).toHaveLength(1)
}

const notCancelable = () => new Stripe.errors.StripeInvalidRequestError({
    type: 'invalid_request_error',
    message: 'You cannot cancel this PaymentIntent because of its status.',
})

/** One intent at Stripe, which refuses to cancel what is being handled, and gives a key it has seen its first answer. */
function mockCancelWithKeys(status: string) {
    const intent = { status }
    const answers = new Map<string, Promise<unknown>>()
    const cancel = () => {
        if (intent.status === 'processing') return Promise.reject(notCancelable())
        intent.status = 'canceled'
        return Promise.resolve({})
    }
    jest.spyOn(stripe.paymentIntents, 'cancel').mockImplementation((_, ...options: unknown[]) => {
        const key = JSON.stringify(options.at(-1) ?? {})
        const answer = (key.includes('idempotencyKey') && answers.get(key)) || cancel()
        answers.set(key, answer)
        return answer as never
    })
    jest.spyOn(stripe.paymentIntents, 'retrieve').mockImplementation(() => Promise.resolve({ ...intent } as never))
    return intent
}

const stripeEvent = (type: Stripe.Event['type'], paymentIntentId: string) => ({
    type,
    data: { object: { id: paymentIntentId } },
}) as unknown as Stripe.Event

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

    describe('when a payment is tried again', () => {
        test('a pending attempt of the holder is canceled and a new one is made', async () => {
            const booking = await createReservation(new Date('2030-05-10'))
            const first = await createPayment(booking)

            const second = await createPayment(booking)

            expect(second.payment?.state).toBe('PROCESSING')
            expect(await readAttempts(booking.id)).toEqual(['CANCELED', 'PENDING'])
            expect(intentsCanceled()).toEqual([intentOf(first)])
        })

        test('Stripe telling of the declined card afterwards leaves the new attempt', async () => {
            const booking = await createReservation(new Date('2030-05-20'))
            const declined = intentOf(await createPayment(booking))
            await createPayment(booking)

            jest.spyOn(stripe.paymentIntents, 'cancel').mockRejectedValue(notCancelable())
            jest.spyOn(stripe.paymentIntents, 'retrieve').mockResolvedValue({ status: 'canceled' } as never)
            await stripeWebhookCallback(stripeEvent('payment_intent.payment_failed', declined))

            expect(await readAttempts(booking.id)).toEqual(['CANCELED', 'PENDING'])
        })

        test('the user who booked may do it, and an admin who pays for them may not', async () => {
            const user = await createUser('cabinagain')
            const admin = await createUser('cabinagainadmin')
            const booking = await createUserReservation(new Date('2031-06-10'), user.id)
            const pay = (payer: typeof user, permissions: Permission[]) => cabinBookingOperations.createPayment({
                params: { bookingId: booking.id, secret: 'not-the-secret', paidById: payer.id },
                data: { provider: 'STRIPE' },
                session: Session.fromJsObject({ user: payer, permissions, memberships: [] }),
            })
            await pay(user, ['LEDGER_USE'])

            await expect(pay(admin, ['LEDGER_USE', 'CABIN_ADMIN']))
                .rejects.toMatchObject(refusal('allerede en betaling under behandling'))
            expect(await readAttempts(booking.id)).toEqual(['PENDING'])

            await pay(user, ['LEDGER_USE'])
            expect(await readAttempts(booking.id)).toEqual(['CANCELED', 'PENDING'])
        })

        test('another\'s pending attempt keeps the dates from who asks for them', async () => {
            const [user, other] = await Promise.all([createUser('cabindates'), createUser('cabindatesother')])
            await prisma.releasePeriod.create({
                data: { releaseTime: new Date(Date.now() - dayMs), releaseUntil: new Date('2040-01-01') },
            })
            const { id: cabinProductId } = await prisma.cabinProduct.create({
                data: { name: 'Hytta', type: 'CABIN', amount: 1 },
            })
            const booking = await createUserReservation(new Date('2031-07-10'), other.id)
            await createPayment(booking)

            await expect(cabinBookingOperations.createCabinBookingUserAttached.internalCall({
                params: { userId: user.id, bookingProducts: [{ cabinProductId, quantity: 1 }] },
                data: {
                    start: booking.start,
                    end: booking.end,
                    acceptedTerms: true,
                    numberOfMembers: 1,
                    numberOfNonMembers: 0,
                },
            })).rejects.toMatchObject(refusal('ikke tilgjengelig'))

            expect(await readAttempts(booking.id)).toEqual(['PENDING'])
            expect(intentsCanceled()).toEqual([])
        })

        test('one that has succeeded at Stripe but is not told of yet is kept, and pays for the booking', async () => {
            const booking = await createReservation(new Date('2031-08-10'))
            const paid = intentOf(await createPayment(booking))
            const held = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })
            jest.spyOn(stripe.paymentIntents, 'cancel').mockRejectedValue(notCancelable())
            jest.spyOn(stripe.paymentIntents, 'retrieve').mockResolvedValue({
                status: 'succeeded',
                latest_charge: { balance_transaction: { fee: 1_23 } },
            } as never)

            await expect(createPayment(booking)).rejects.toMatchObject(refusal('allerede gjennomført'))
            expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).toEqual(held)

            await stripeWebhookCallback(stripeEvent('payment_intent.succeeded', paid))
            expect(await readAttempts(booking.id)).toEqual(['SUCCEEDED'])
            expect(stripe.paymentIntents.create).toHaveBeenCalledTimes(1)
        })

        test('one that Stripe would not cancel is kept, and no other is made', async () => {
            const booking = await createReservation(new Date('2031-09-10'))
            await createPayment(booking)
            jest.spyOn(stripe.paymentIntents, 'cancel').mockRejectedValue(new Error('Stripe is down'))
            jest.spyOn(stripe.paymentIntents, 'retrieve').mockResolvedValue({ status: 'processing' } as never)

            await expect(createPayment(booking)).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })

            expect(await readAttempts(booking.id)).toEqual(['PENDING'])
        })

        describe('after the first was being handled when it was tried, and was then declined unheard of', () => {
            async function declinedAfterTried(start: string) {
                const booking = await createReservation(new Date(start))
                await createPayment(booking)
                const intent = mockCancelWithKeys('processing')
                await expect(createPayment(booking)).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
                intent.status = 'requires_payment_method'
                return { booking, intent }
            }

            test('the holder can pay again', async () => {
                const { booking, intent } = await declinedAfterTried('2032-01-10')

                await createPayment(booking)

                expect(intent.status).toBe('canceled')
                expect(await readAttempts(booking.id)).toEqual(['CANCELED', 'PENDING'])
            })

            test('the ledger sweeper can cancel it', async () => {
                const { booking, intent } = await declinedAfterTried('2032-02-10')
                await prisma.ledgerTransaction.updateMany({
                    where: { bookingId: booking.id },
                    data: { createdAt: new Date(Date.now() - stalePendingTransactionMs - 1000) },
                })

                await cancelStaleLedgerTransactions()

                expect(intent.status).toBe('canceled')
                expect(await readAttempts(booking.id)).toEqual(['CANCELED'])
            })
        })

        test('of two tries at once, one is left to pay with and the other is told it was stopped', async () => {
            const booking = await createReservation(new Date('2031-10-10'))

            const tries = await Promise.allSettled([createPayment(booking), createPayment(booking)])

            await expectOneLiveIntent(booking.id)
            for (const attempt of tries) {
                expect(attempt).toMatchObject(attempt.status === 'fulfilled'
                    ? { value: { payment: { state: 'PROCESSING' } } }
                    : { reason: { errorCode: 'BAD PARAMETERS' } })
            }
        })

        test('a try stopped before it was sent to Stripe is refused, and is never sent', async () => {
            const booking = await createReservation(new Date('2031-11-10'))
            const initiate = ledgerTransactionOperations.initiate.internalCall
            jest.spyOn(ledgerTransactionOperations.initiate, 'internalCall').mockImplementationOnce(async args => {
                await createPayment(booking)
                return initiate(args)
            })

            await expect(createPayment(booking)).rejects.toMatchObject(refusal('avbrutt'))

            expect(await readAttempts(booking.id)).toEqual(['CANCELED', 'PENDING'])
            expect(stripe.paymentIntents.create).toHaveBeenCalledTimes(1)
        })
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

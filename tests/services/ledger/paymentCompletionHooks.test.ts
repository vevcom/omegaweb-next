import { prisma } from '@/prisma/client'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import { paymentOperations } from '@/services/ledger/payments/operations'
import { runNextPaymentCompletionHook } from '@/services/ledger/transactions/paymentCompletionHooks'
import { blocksCalendar } from '@/services/cabin/booking/operations'
import { userOperations } from '@/services/users/operations'
import logger from '@/lib/logger'
import { recordSentMail } from 'tests/utils'
import { manualReviewOperations } from '@/services/ledger/transactions/manualReviews/operations'
import { render } from '@react-email/render'
import { beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

const PRICE = 50_00
const dayMs = 24 * 60 * 60 * 1000

async function createAccount(username: string) {
    const user = await userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
    return ledgerAccountOperations.read.internalCall({ params: { userId: user.id } })
}

/** A SUCCEEDED manual deposit, which gives the account a balance to pay with. */
async function createSucceededDeposit(ledgerAccountId: number) {
    const payment = await paymentOperations.createManual.internalCall({
        params: { funds: PRICE, manualFees: 0 },
    })
    return ledgerTransactionOperations.create.internalCall({
        params: { purpose: 'DEPOSIT', ledgerEntries: [{ ledgerAccountId, funds: PRICE }], paymentId: payment.id },
    })
}

/** A guest's reservation, still holding its dates until it is paid for. */
function createReservation(start: Date) {
    return prisma.booking.create({
        data: {
            type: 'CABIN',
            start,
            end: new Date(start.getTime() + 2 * dayMs),
            numberOfMembers: 1,
            numberOfNonMembers: 0,
            totalPrice: PRICE,
            secret: `secret-${start.getTime()}`,
            transactionTimeout: new Date(Date.now() + 10 * 60 * 1000),
            guestUser: {
                create: { firstname: 'Gjest', lastname: 'Gjestesen', email: 'gjest@example.com', mobile: '12345678' },
            },
        },
    })
}

/** Pays for the booking from a fresh account's balance, so the transaction succeeds at once. */
async function payForBooking(bookingId: number, username: string) {
    const payer = await createAccount(username)
    const cabin = await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: `Hytte ${username}` } })
    await createSucceededDeposit(payer.id)
    return ledgerTransactionOperations.create.internalCall({
        params: {
            purpose: 'CABIN_BOOKING',
            ledgerEntries: [
                { ledgerAccountId: cabin.id, funds: PRICE },
                { ledgerAccountId: payer.id, funds: -PRICE },
            ],
            bookingId,
        },
    })
}

/** When the transaction's completion hook was requested and when it ran, if ever. */
const completionOf = (transactionId: number) => prisma.ledgerTransaction.findUniqueOrThrow({
    where: { id: transactionId },
    select: { completionHookRequestedAt: true, completionHookRanAt: true },
})

let sentMail: ReturnType<typeof recordSentMail>

beforeEach(async () => {
    sentMail = recordSentMail()
    // Each test starts with an empty queue, whatever the ones before it left behind.
    await prisma.ledgerTransaction.updateMany({
        where: { completionHookRequestedAt: { not: null }, completionHookRanAt: null },
        data: { completionHookRanAt: new Date() },
    })
})

describe('payment completion', () => {
    test('a succeeded cabin booking waits for the worker, and a deposit does not', async () => {
        const booking = await createReservation(new Date('2031-01-10'))
        const transaction = await payForBooking(booking.id, 'completionwaits')
        const deposit = await createSucceededDeposit((await createAccount('completiondeposit')).id)

        expect(transaction.state).toBe('SUCCEEDED')
        expect(await completionOf(transaction.id))
            .toEqual({ completionHookRequestedAt: expect.any(Date), completionHookRanAt: null })
        expect(await completionOf(deposit.id)).toEqual({ completionHookRequestedAt: null, completionHookRanAt: null })
        // Nothing is confirmed until the worker gets to it.
        expect(sentMail).not.toHaveBeenCalled()
    })

    test('the worker confirms the booking once and sends one confirmation', async () => {
        const booking = await createReservation(new Date('2031-02-10'))
        const transaction = await payForBooking(booking.id, 'completionruns')

        expect(await runNextPaymentCompletionHook()).toBe(true)
        expect(await runNextPaymentCompletionHook()).toBe(false)

        const { completionHookRequestedAt, completionHookRanAt } = await completionOf(transaction.id)
        expect(completionHookRanAt!.getTime()).toBeGreaterThanOrEqual(completionHookRequestedAt!.getTime())
        expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
            .toMatchObject({ transactionTimeout: null, canceled: null })
        expect(sentMail).toHaveBeenCalledTimes(1)
    })

    test('the confirmation goes to the one who booked, and says what is booked', async () => {
        const booking = await createReservation(new Date('2031-09-10'))
        await payForBooking(booking.id, 'completionsays')
        jest.mocked(render).mockImplementationOnce(async element => renderToStaticMarkup(element))

        await runNextPaymentCompletionHook()

        expect(sentMail.mock.calls).toEqual([[{
            to: 'gjest@example.com',
            subject: 'Bekreftelse på hyttebooking',
            from: 'noreply@omega.ntnu.no',
            html: expect.stringMatching(/Hei Gjest,.*Antall medlemmer: 1</),
        }]])
    })

    test('a booking whose confirmation cannot be made is flagged as one whose confirmation is not sent', async () => {
        const booking = await createReservation(new Date('2031-10-10'))
        const transaction = await payForBooking(booking.id, 'completionnohtml')
        jest.mocked(render).mockRejectedValueOnce(new Error('It failed'))

        expect(await runNextPaymentCompletionHook()).toBe(true)

        expect(sentMail).not.toHaveBeenCalled()
        expect(await prisma.manualTransactionReview.findMany({ where: { transactionId: transaction.id } }))
            .toMatchObject([{ problem: 'COMPLETION_HOOK_FAILED', problemDescription: expect.stringContaining('står') }])
    })

    test('the confirmation is sent once the booking is saved, so a slow mail server cannot undo it', async () => {
        const booking = await createReservation(new Date('2031-06-10'))
        await payForBooking(booking.id, 'completionslowmail')
        const whenSent: unknown[] = []
        sentMail.mockImplementationOnce(async () => {
            whenSent.push(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
        })

        await runNextPaymentCompletionHook()

        expect(whenSent).toMatchObject([{ transactionTimeout: null }])
    })

    test('a booking stands when its confirmation is not sent, which is flagged once and not retried', async () => {
        const booking = await createReservation(new Date('2031-07-10'))
        const transaction = await payForBooking(booking.id, 'completionnomail')
        sentMail.mockRejectedValueOnce(new Error('SMTP is down'))

        expect(await runNextPaymentCompletionHook()).toBe(true)
        expect(await runNextPaymentCompletionHook()).toBe(false)

        expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
            .toMatchObject({ transactionTimeout: null, canceled: null })
        expect(sentMail).toHaveBeenCalledTimes(1)
        expect(await prisma.manualTransactionReview.findMany({ where: { transactionId: transaction.id } }))
            .toMatchObject([{ problem: 'COMPLETION_HOOK_FAILED', problemDescription: expect.stringContaining('står') }])
    })

    test('a confirmation neither sent nor flagged is logged with which booking it is', async () => {
        const booking = await createReservation(new Date('2031-08-10'))
        const transaction = await payForBooking(booking.id, 'completionnoreview')
        sentMail.mockRejectedValueOnce(new Error('SMTP is down'))
        jest.spyOn(prisma.manualTransactionReview, 'create').mockRejectedValueOnce(new Error('It failed'))
        const logged = jest.spyOn(logger, 'error')

        expect(await runNextPaymentCompletionHook()).toBe(true)

        expect(logged.mock.calls.map(([message]) => message)).toEqual(expect.arrayContaining([
            expect.stringMatching(`Hyttebooking ${booking.id} er betalt og står.*transaksjon ${transaction.id},`),
            expect.stringMatching(`Could not record a manual review.*transaksjon ${transaction.id},`),
        ]))
        expect(await prisma.manualTransactionReview.count({ where: { transactionId: transaction.id } })).toBe(0)
        expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
            .toMatchObject({ transactionTimeout: null, canceled: null })
    })

    test('a failing hook is rolled back, flagged once and not retried', async () => {
        const booking = await createReservation(new Date('2031-03-10'))
        const transaction = await payForBooking(booking.id, 'completionfails')
        // Its dates are taken by another booking, and flagging that for an admin fails.
        await prisma.booking.update({
            where: { id: booking.id },
            data: { transactionTimeout: new Date(Date.now() - 60 * 1000) },
        })
        const other = await createReservation(new Date('2031-03-11'))
        await prisma.booking.update({ where: { id: other.id }, data: { transactionTimeout: null } })
        jest.spyOn(manualReviewOperations.create, 'internalCall').mockRejectedValueOnce(new Error('It failed'))

        expect(await runNextPaymentCompletionHook()).toBe(true)
        expect(await runNextPaymentCompletionHook()).toBe(false)

        // Marked as run even though it failed, so it isn't tried again.
        expect((await completionOf(transaction.id)).completionHookRanAt).toEqual(expect.any(Date))
        // The cancellation happened before the failure, and went back with it.
        expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).toMatchObject({ canceled: null })
        expect(await prisma.manualTransactionReview.findMany({ where: { transactionId: transaction.id } }))
            .toMatchObject([{ problem: 'COMPLETION_HOOK_FAILED' }])
        expect(sentMail).not.toHaveBeenCalled()
        // The payment itself still stands.
        expect(await prisma.ledgerTransaction.findUniqueOrThrow({ where: { id: transaction.id } }))
            .toMatchObject({ state: 'SUCCEEDED' })
    })

    test('a booking paid within its hold keeps its dates past the hold, until the worker confirms it', async () => {
        const booking = await createReservation(new Date('2031-04-10'))
        const transaction = await payForBooking(booking.id, 'completionslowworker')
        // Paid two minutes ago, and the hold ran out a minute ago, with the worker down since.
        await prisma.ledgerTransaction.update({
            where: { id: transaction.id },
            data: { completionHookRequestedAt: new Date(Date.now() - 2 * 60 * 1000) },
        })
        await prisma.booking.update({
            where: { id: booking.id },
            data: { transactionTimeout: new Date(Date.now() - 60 * 1000) },
        })

        expect(await prisma.booking.count({ where: { id: booking.id, ...blocksCalendar() } })).toBe(1)

        expect(await runNextPaymentCompletionHook()).toBe(true)
        expect(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
            .toMatchObject({ transactionTimeout: null, canceled: null })
        expect(sentMail).toHaveBeenCalledTimes(1)
    })

    test('a booking paid after its hold ran out loses to one that took its dates, whichever completes first', async () => {
        const late = await createReservation(new Date('2031-05-10'))
        const lateTransaction = await payForBooking(late.id, 'completionlatepayer')
        const onTime = await createReservation(new Date('2031-05-11'))
        const onTimeTransaction = await payForBooking(onTime.id, 'completionontimepayer')

        // The late booking's hold ran out before its payment succeeded, and the other booking took
        // the dates in between. The on-time payment is completed first.
        await prisma.booking.update({
            where: { id: late.id },
            data: { transactionTimeout: new Date(Date.now() - 10 * 60 * 1000) },
        })
        await prisma.ledgerTransaction.update({
            where: { id: onTimeTransaction.id },
            data: { completionHookRequestedAt: new Date(Date.now() - 2 * 60 * 1000) },
        })
        await prisma.ledgerTransaction.update({
            where: { id: lateTransaction.id },
            data: { completionHookRequestedAt: new Date(Date.now() - 60 * 1000) },
        })

        expect(await runNextPaymentCompletionHook()).toBe(true)
        expect(await runNextPaymentCompletionHook()).toBe(true)

        expect(await prisma.booking.findUniqueOrThrow({ where: { id: onTime.id } }))
            .toMatchObject({ transactionTimeout: null, canceled: null })
        expect(await prisma.booking.findUniqueOrThrow({ where: { id: late.id } }))
            .toMatchObject({ canceled: expect.any(Date) })
        expect(await prisma.manualTransactionReview.findMany({ where: { transactionId: lateTransaction.id } }))
            .toMatchObject([{ problem: 'CABIN_DOUBLE_BOOKING' }])
    })
})

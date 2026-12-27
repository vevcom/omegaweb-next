import { sendCabinBookingConfirmationMail } from '@/lib/email/systemMail/cabinBookingConfirmation'
import { refundOperations } from '@/services/ledger/refunds/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { findAvailabilityConflict } from '@/services/cabin/booking/operations'
import { manualReviewOperations } from '@/services/ledger/transactions/manualReviews/operations'
import logger from '@/lib/logger'
import type { ConfirmedBooking } from '@/lib/email/systemMail/cabinBookingConfirmation'
import type { ExpandedLedgerTransaction } from '@/services/ledger/transactions/types'
import type { Prisma } from '@/prisma-generated-pn-types'

type Recipient = { email: string, firstname: string } | null

/**
 * Run by the payment completion worker once a cabin booking's transaction has SUCCEEDED (see
 * paymentCompletionHooks.ts). Clears the reservation window, and gives the sending of the confirmation.
 */
export async function cabinBookingPaymentCompletionHook(
    transaction: ExpandedLedgerTransaction,
    { prisma }: { prisma: Prisma.TransactionClient },
): Promise<(() => Promise<void>) | null> {
    if (transaction.bookingId === null) return null

    const booking = await prisma.booking.findUniqueOrThrow({
        where: { id: transaction.bookingId },
        include: { BookingProduct: { include: { product: { select: { amount: true } } } } },
    })

    // A booking paid within its hold blocked the calendar the whole time, so nothing else can have
    // taken its dates. Checking anyway would let a booking paid after its own hold ran out win.
    const paidWithinHold = booking.transactionTimeout === null || (
        transaction.completionHookRequestedAt !== null
        && transaction.completionHookRequestedAt <= booking.transactionTimeout
    )

    // Backstop: the hold is time-boxed, so a late Stripe webhook can arrive after another booking
    // took the same dates. The ledger sweeper cancels stale attempts, but not before the hold ends
    // or while the worker is down.
    const conflicting = !paidWithinHold && await findAvailabilityConflict(prisma, {
        id: booking.id,
        type: booking.type,
        start: booking.start,
        end: booking.end,
        products: booking.BookingProduct.map(bookingProduct => ({
            cabinProductId: bookingProduct.cabinProductId,
            quantity: bookingProduct.quantity,
            amount: bookingProduct.product.amount,
        })),
    })

    if (conflicting) {
        await prisma.booking.update({ where: { id: booking.id }, data: { canceled: new Date() } })

        if (booking.userId) {
            const payerAccount = await ledgerAccountOperations.read.internalCall({
                params: { userId: booking.userId },
                prisma,
            })
            await refundOperations.reverseTransaction.internalCall({
                params: {
                    originalTransactionId: transaction.id,
                    reason: 'Hytta ble dobbeltbooket av en annen reservasjon mens betalingen pågikk.',
                    refundTo: payerAccount.id,
                },
                prisma,
            })
        } else {
            // A guest has no ledger account, so a human must refund through Stripe. Uses the ambient
            // prisma, so the review rolls back with the booking cancellation.
            await manualReviewOperations.create.internalCall({
                params: {
                    transactionId: transaction.id,
                    problem: 'CABIN_DOUBLE_BOOKING',
                    problemDescription: 'Hytta ble dobbeltbooket av en annen reservasjon mens betalingen pågikk for '
                        + `booking ${booking.id}, men gjesten har ingen konto å refundere til automatisk.`,
                },
                prisma,
            })
        }
        return null
    }

    const confirmedBooking = await prisma.booking.update({
        where: { id: transaction.bookingId },
        data: { transactionTimeout: null },
        include: {
            user: { select: { email: true, firstname: true } },
            guestUser: { select: { email: true, firstname: true } },
        },
    })

    return () => sendBookingConfirmation(transaction.id, confirmedBooking)
}

/**
 * Sent once payment succeeds, not at reservation time - a reservation may still expire unpaid.
 * The booker is a user or a guest; a booking with neither (an event blocking the cabin) confirms
 * nothing. The booking stands whether or not the mail server takes the mail, so when it does not, an
 * admin is told to tell the booker.
 */
async function sendBookingConfirmation(
    transactionId: number,
    booking: ConfirmedBooking & {
        id: number,
        userId: number | null,
        guestUserId: number | null,
        user: Recipient,
        guestUser: Recipient,
    },
) {
    const recipient = booking.user ?? booking.guestUser
    if (!recipient) return

    try {
        await sendCabinBookingConfirmationMail(recipient, booking)
    } catch (error) {
        await manualReviewOperations.create.internalCall({
            params: {
                transactionId,
                problem: 'COMPLETION_HOOK_FAILED',
                problemDescription: `Hyttebooking ${booking.id} er betalt og står, men e-posten som bekrefter den ble `
                    + 'ikke bekreftet sendt. Gi beskjed til den som booket.',
                error,
            },
        }).catch((reviewError: unknown) => {
            // Nothing tries this again, so the log is the only place left that says it.
            const payer = booking.userId === null ? `guest ${booking.guestUserId}` : `user ${booking.userId}`
            logger.error(
                `Cabin booking ${booking.id} of ${payer}, paid in transaction ${transactionId}, stands without its `
                + 'confirmation, and no review of it could be made', { error: reviewError }
            )
        })
    }
}

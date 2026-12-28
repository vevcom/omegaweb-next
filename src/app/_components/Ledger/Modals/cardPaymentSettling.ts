import { readLedgerTransactionStateByPaymentAction } from '@/capabilities/ledger/transactions/actions'
import type { ExpandedPayment } from '@/services/ledger/payments/types'
import type { StripePaymentRef } from '@/components/Stripe/StripePayment'

const SETTLE_POLL_INTERVAL_MS = 500
const SETTLE_TIMEOUT_MS = 10_000

/**
 * Confirms a payment by card with Stripe's element, with the client secret the action that made it
 * gave. Gives the message it is refused with, or null.
 */
export async function confirmPayment(payment: ExpandedPayment, element: StripePaymentRef | null) {
    // Stripe payments are the only payments that need confirmation
    if (payment.provider !== 'STRIPE') return null

    const clientSecret = payment.stripePayment?.clientSecret
    if (!clientSecret) return 'Noe gikk galt ved opprettelse av betalingen.'

    if (!element) return 'Noe gikk galt da Stripe skulle lastes inn.'

    return await element.confirmPayment(clientSecret)
}

/**
 * Waits for the Stripe webhook to settle the transaction a confirmed payment was made for, so the
 * page refreshes with the new balance. Gives up after a while and returns PENDING, since the webhook
 * will still settle it later. This is not so clean, but works for now.
 *
 * `bookingSecret` is that of the cabin booking paid for, by which a visitor may read the state.
 */
export async function waitForSettledTransaction(paymentId: number, bookingSecret?: string) {
    // Called as the action alone: the authorizer's data is the accounts of the transaction, who pays and
    // the booking paid for, which only the server knows, so it is the server that decides it.
    const deadline = Date.now() + SETTLE_TIMEOUT_MS
    while (Date.now() < deadline) {
        const result = await readLedgerTransactionStateByPaymentAction({ params: { paymentId, bookingSecret } })
        if (!result.success) break
        if (result.data !== 'PENDING') return result.data
        await new Promise(resolve => setTimeout(resolve, SETTLE_POLL_INTERVAL_MS))
    }
    return 'PENDING'
}

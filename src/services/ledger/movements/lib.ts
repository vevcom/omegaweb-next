import type { ExpandedPayment } from '@/services/ledger/payments/types'

export const ledgerMovementLib = {
    withFullPayment,
} as const

/**
 * `ledgerTransactionOperations.create` returns a payment without its clientSecret. The callers
 * created the payment themselves, so swap in the full one for their modal to read.
 */
function withFullPayment<Transaction extends { payment: unknown }>(
    transaction: Transaction,
    payment: ExpandedPayment
): Omit<Transaction, 'payment'> & { payment: ExpandedPayment } {
    return { ...transaction, payment }
}

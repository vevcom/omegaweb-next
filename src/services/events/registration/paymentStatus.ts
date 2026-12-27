import { validTransactionFilter } from '@/services/ledger/transactions/constants'
import type { EventRegistrationOfUser } from './types'
import type { Prisma } from '@/prisma-generated-pn-types'

/** What `isPaid` reads of a registration. */
export const paidSelection = {
    manuallyPaid: true,
    ledgerTransactions: { where: validTransactionFilter, select: { id: true }, take: 1 },
} as const satisfies Prisma.EventRegistrationSelect

/** The registrations `isPaid` holds for, as a filter. */
export const paidFilter = {
    OR: [{ manuallyPaid: true }, { ledgerTransactions: { some: validTransactionFilter } }],
} as const satisfies Prisma.EventRegistrationWhereInput

export type PaymentStatus = 'NOT_REGISTERED' | 'WAITING_LIST' | 'PAID' | 'UNPAID'

/** Where the visitor stands with paying for the variant. Only a registration holding a place is paid for. */
export function paymentStatus(registration: EventRegistrationOfUser | null): PaymentStatus {
    if (!registration) return 'NOT_REGISTERED'
    if (registration.state === 'WAITING_LIST') return 'WAITING_LIST'
    if (isPaid(registration)) return 'PAID'
    return 'UNPAID'
}

/** Whether a registration is paid for, by hand or through the ledger. */
export function isPaid(registration: { manuallyPaid: boolean, ledgerTransactions: { id: number }[] }) {
    return registration.manuallyPaid || registration.ledgerTransactions.length > 0
}

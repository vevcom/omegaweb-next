import { validTransactionFilter } from '@/services/ledger/transactions/constants'
import type { Prisma } from '@/prisma-generated-pn-types'

/** An open request with what those who answer it are shown of the registration. */
export const openDeregistrationSelection = {
    id: true,
    reason: true,
    requestedAt: true,
    suggestedDots: true,
    user: { select: { firstname: true, lastname: true } },
    registration: {
        select: {
            manuallyPaid: true,
            ledgerTransactions: { where: validTransactionFilter, select: { id: true } },
            slot: { select: { start: true, end: true } },
            quota: { select: { variant: { select: { name: true, takesPayment: true } } } },
        },
    },
} as const satisfies Prisma.EventDeregistrationRequestSelect

/** The request an administrator answers, with what the answer goes by and what the user is told of it. */
export const answeredDeregistrationSelection = {
    id: true,
    state: true,
    eventId: true,
    user: { select: { id: true, email: true } },
    event: { select: { name: true, _count: { select: { variants: true } } } },
    registration: {
        select: {
            id: true,
            attendedAt: true,
            manuallyPaid: true,
            ledgerTransactions: { where: validTransactionFilter, select: { id: true } },
            quota: { select: { variant: { select: { id: true, name: true } } } },
        },
    },
} as const satisfies Prisma.EventDeregistrationRequestSelect

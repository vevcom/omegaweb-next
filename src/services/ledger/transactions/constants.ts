import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { ServiceErrorCode } from '@/services/error'
import type { LedgerTransaction, Prisma } from '@/prisma-generated-pn-types'

// How long a PENDING transaction, such as an abandoned Stripe checkout, stays open before the
// ledger sweeper cancels it.
export const stalePendingTransactionMs = 30 * 60 * 1000

// A SUCCEEDED transaction that hasn't been refunded. A refund leaves the original SUCCEEDED,
// so use this instead of checking state alone to ask "has this been paid for".
export const validTransactionFilter = {
    state: 'SUCCEEDED',
    refundOf: null,
} satisfies Prisma.LedgerTransactionWhereInput

// The variant, and through it the event, a registration's payment is for.
const eventVariantOfPaymentSelection = {
    name: true,
    event: { select: { name: true, location: true, eventStart: true, eventEnd: true } },
} as const satisfies Prisma.EventVariantSelect

export const expandedLedgerTransactionIncluder = {
    ledgerEntries: true,
    payment: {
        include: {
            // Never clientSecret/paymentIntentId: both sides can read this. The payer gets
            // the clientSecret from ExpandedPayment instead.
            stripePayment: { select: { createdAt: true, updatedAt: true } },
            manualPayment: true,
        },
    },
    booking: {
        // Never secret, notes, tenantNotes, userId or guestUserId: both sides can read this.
        select: {
            start: true,
            end: true,
            numberOfMembers: true,
            numberOfNonMembers: true,
            totalPrice: true,
            event: { select: { name: true } },
        },
    },
    // A paid registration holds a place, shown through its quota, or sits on the waiting list of its
    // variant should it have lost the place after paying.
    eventRegistration: {
        include: {
            quota: { select: { name: true, variant: { select: eventVariantOfPaymentSelection } } },
            waitingListVariant: { select: eventVariantOfPaymentSelection },
        },
    },
    purchase: {
        include: {
            shop: { select: { name: true } },
            PurchaseProduct: { include: { product: { select: { name: true } } } },
        },
    },
} as const satisfies Prisma.LedgerTransactionInclude

export const ledgerTransactionPageOrder: SortKeys<
    Pick<LedgerTransaction, 'createdAt' | 'id'>,
    Prisma.LedgerTransactionWhereInput,
    Prisma.LedgerTransactionOrderByWithRelationInput
> = [
    { cursor: 'createdAt', direction: 'desc', column: <At>(createdAt: At) => ({ createdAt }) },
    { cursor: 'id', direction: 'desc', column: <At>(id: At) => ({ id }) },
]

/**
 * Every reason a transaction fails for, with the error code a caller reports it under. Broken
 * invariants are SERVER ERROR since no input from a user can cause them.
 */
export const ledgerTransactionFailures = {
    frozenAccount: { reason: 'En eller flere kontoer er frossene.', errorCode: 'ACCOUNT FROZEN' },
    failedPayment: { reason: 'Betaling mislyktes.', errorCode: 'BAD PARAMETERS' },
    paymentAlreadyUsed: { reason: 'Betalingen er allerede brukt av en annen transaksjon.', errorCode: 'BAD PARAMETERS' },
    mismatchedSigns: { reason: 'Ugyldige beløp og/eller gebyrer.', errorCode: 'SERVER ERROR' },
    invalidAmountSum: { reason: 'Ugyldig totalbeløp.', errorCode: 'SERVER ERROR' },
    insufficientFunds: { reason: 'Ikke nok midler for å utføre transaksjonen.', errorCode: 'INSUFFICIENT FUNDS' },
    missingFees: { reason: 'Manglende gebyrer.', errorCode: 'SERVER ERROR' },
    invalidFeesSum: { reason: 'Ugyldig sum av gebyrer.', errorCode: 'SERVER ERROR' },
} as const satisfies Record<string, { reason: string, errorCode: ServiceErrorCode }>

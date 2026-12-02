import type { LedgerTransactionPurpose } from '@/prisma-generated-pn-types'

// Money that entered or left the ledger, a deposit or a payout, takes a real transfer to undo, and a
// refund is itself a correction.
export const refundablePurposes: readonly LedgerTransactionPurpose[] = ['SHOP_PURCHASE', 'EVENT_PAYMENT', 'CABIN_BOOKING']

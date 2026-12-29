'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import type { LedgerTransactionPurpose, LedgerTransactionState } from '@/prisma-generated-pn-types'

/** What each purpose and state of a transaction is called, in the reader's language. */
export default function useTransactionNames() {
    const pickText = usePickText()

    const transactionPurposeNames: Record<LedgerTransactionPurpose, string> = {
        SHOP_PURCHASE: pickText(texts.shopPurchase),
        EVENT_PAYMENT: pickText(texts.eventPayment),
        CABIN_BOOKING: pickText(texts.cabinBooking),
        DEPOSIT: pickText(texts.deposit),
        PAYOUT: pickText(texts.payout),
        REFUND: pickText(texts.refund),
    }

    const transactionStateNames: Record<LedgerTransactionState, string> = {
        PENDING: pickText(texts.pending),
        SUCCEEDED: pickText(texts.succeeded),
        FAILED: pickText(texts.failed),
        CANCELED: pickText(texts.canceled),
    }

    return { transactionPurposeNames, transactionStateNames }
}

import { texts } from '@/services/ledger/texts'
import { STRIPE_MINIMUM_PAYMENT_AMOUNT } from '@/services/ledger/payments/constants'
import { displayAmount } from '@/lib/currency/convert'
import { issueMessage } from '@/lib/fields/issueMessage'
import { PaymentProvider } from '@/prisma-generated-pn-types'
import { z } from 'zod'

const ledgerMovementParamsFieldSchemas = z.object({
    ledgerAccountId: z.number(),
    paidById: z.number().optional(),
})

const ledgerMovementDataFieldSchemas = z.object({
    provider: z.nativeEnum(PaymentProvider),
    funds: z.number().int(),
    manualFees: z.number().nonnegative().default(0),
    fees: z.number().nonnegative(issueMessage(texts.feesNegative)).default(0),
    // Only honored for MANUAL movements, which already require LEDGER_ADMIN (see the payments' createManual).
    // For every other provider the transaction's description is left unset so that it falls back to
    // a translated purpose label instead (see LedgerTransactionRow).
    description: z.string().optional(),
})

export const depositParams = ledgerMovementParamsFieldSchemas.pick({ ledgerAccountId: true, paidById: true })

export const depositData = ledgerMovementDataFieldSchemas.pick({
    provider: true,
    funds: true,
    manualFees: true,
    description: true,
}).refine(
    ({ provider, funds }) => provider !== 'STRIPE' || funds >= STRIPE_MINIMUM_PAYMENT_AMOUNT,
    issueMessage(texts.cardDepositTooSmall(displayAmount(STRIPE_MINIMUM_PAYMENT_AMOUNT, false))),
)

export const payoutParams = ledgerMovementParamsFieldSchemas.pick({ ledgerAccountId: true })

export const payoutData = ledgerMovementDataFieldSchemas.pick({
    fees: true,
    description: true,
}).extend({
    // A payout has no minimum, and its funds default to 0, unlike a deposit's.
    funds: z.number().nonnegative(issueMessage(texts.amountNegative)).default(0),
}).refine(({ funds, fees }) => funds || fees, issueMessage(texts.amountOrFeesRequired))

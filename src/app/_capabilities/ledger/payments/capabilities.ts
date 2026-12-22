import { paymentContract } from '@/services/ledger/payments/contract'
import { defineCapabilities } from '@/services/serviceContract'

// No payment is made from the frontend. A page asks the authorizer of a manual payment, which a deposit
// or a payout it offers makes.
export const paymentCapabilities = defineCapabilities(paymentContract, {})

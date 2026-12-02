import { createDepositAction, createPayoutAction } from './actions'
import { ledgerMovementContract } from '@/services/ledger/movements/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const ledgerMovementCapabilities = defineCapabilities(ledgerMovementContract, {
    createDeposit: createDepositAction,
    createPayout: createPayoutAction,
})

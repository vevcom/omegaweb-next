'use server'
import { ledgerMovementOperations } from '@/services/ledger/movements/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createDepositAction = makeAction(ledgerMovementOperations.createDeposit)
export const createPayoutAction = makeAction(ledgerMovementOperations.createPayout)

'use server'

import { refundOperations } from './operations'
import { makeAction } from '@/services/serverAction'

export const refundLedgerTransactionAction = makeAction(refundOperations.refund)

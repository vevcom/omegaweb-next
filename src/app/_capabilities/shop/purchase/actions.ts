'use server'
import { makeAction } from '@/lib/capabilities/makeAction'
import { purchaseOperations } from '@/services/shop/purchase/operations'

export const createPurchaseAction = makeAction(purchaseOperations.create)

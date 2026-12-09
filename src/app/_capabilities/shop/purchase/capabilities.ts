import { createPurchaseAction } from './actions'
import { purchaseContract } from '@/services/shop/purchase/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const purchaseCapabilities = defineCapabilities(purchaseContract, {
    create: createPurchaseAction,
})

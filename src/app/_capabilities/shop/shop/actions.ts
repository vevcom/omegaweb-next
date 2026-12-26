'use server'
import { shopOperations } from '@/services/shop/shop/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createShopAction = makeAction(shopOperations.create)
export const updateShopAction = makeAction(shopOperations.update)
export const connectShopToLedgerAccountAction = makeAction(shopOperations.connectToLedgerAccount)
export const updateShopRegularLevelVisibilityAction = makeAction(shopOperations.visibility.updateRegularLevel)
export const updateShopAdminLevelVisibilityAction = makeAction(shopOperations.visibility.updateAdminLevel)
export const createShopProductAction = makeAction(shopOperations.createProduct)
export const connectShopProductAction = makeAction(shopOperations.connectProduct)
export const updateShopProductAction = makeAction(shopOperations.updateProduct)

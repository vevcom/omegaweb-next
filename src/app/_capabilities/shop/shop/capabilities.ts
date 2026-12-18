import {
    connectShopProductAction,
    connectShopToLedgerAccountAction,
    createShopAction,
    createShopProductAction,
    updateShopAction,
    updateShopAdminLevelVisibilityAction,
    updateShopProductAction,
    updateShopRegularLevelVisibilityAction,
} from './actions'
import { shopContract } from '@/services/shop/shop/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const shopCapabilities = defineCapabilities(shopContract, {
    visibility: {
        updateRegularLevel: updateShopRegularLevelVisibilityAction,
        updateAdminLevel: updateShopAdminLevelVisibilityAction,
    },
    create: createShopAction,
    update: updateShopAction,
    connectToLedgerAccount: connectShopToLedgerAccountAction,
    createProduct: createShopProductAction,
    connectProduct: connectShopProductAction,
    updateProduct: updateShopProductAction,
})

import { shopAdminLevel, shopRegularLevel } from './auth'
import { shopDataFieldSchemas, shopParamsFieldSchemas } from './schemas'
import { productDataFieldSchemas } from '@/services/shop/product/schemas'
import { ledgerAccountAccess } from '@/services/ledger/accounts/ownership'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { Require } from '@/auth/authorizer/Require'
import { visibleTo } from '@/auth/visibility/visibleTo'
import { defineContract } from '@/services/serviceContract'

/** What a shop is called and how it is described. */
const shopDetails = shopDataFieldSchemas.pick({
    name: true,
    description: true,
})

const shopId = shopParamsFieldSchemas.pick({
    shopId: true,
})

export const shopContract = defineContract('shops', {
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: shopId,
        authorizers: {
            readDoubleLevelMatrix: shopRegularLevel,
            updateRegularLevel: shopAdminLevel,
            updateAdminLevel: shopAdminLevel,
        },
    }),
    create: {
        data: shopDataFieldSchemas.pick({
            name: true,
            description: true,
            visibilityAdminRequirements: true,
            visibilityRegularRequirements: true,
        }),
        authorizer: Require.permission('SHOP_ADMIN'),
    },
    readMany: {
        authorizer: Require.permission('SHOP_ADMIN').or().filter(visibleTo),
    },
    read: {
        params: shopId,
        authorizer: shopRegularLevel,
    },
    update: {
        params: shopId,
        data: shopDetails,
        authorizer: shopAdminLevel,
    },
    // A shop's purchases are credited to the account it is linked to, so linking takes access to
    // that account on top of administering the shop. Needs `{ accounts }` as well.
    connectToLedgerAccount: {
        params: shopId,
        data: shopDataFieldSchemas.pick({
            ledgerAccountId: true,
        }),
        authorizer: Require.allOf(shopAdminLevel, ledgerAccountAccess('LEDGER_ADMIN')),
    },
    // What the shop sells, and at what price, is part of administering it. Creating a product
    // from a shop puts a new product in the catalogue, which harms no other shop; changing a
    // product that other shops sell is the catalogue's business (see the product's update).
    // A product created from a shop is what the product service stores, at a price the shop
    // sells it for, which also becomes its suggested price.
    createProduct: {
        params: shopId,
        data: productDataFieldSchemas.pick({
            name: true,
            description: true,
            barcode: true,
            price: true,
        }),
        authorizer: shopAdminLevel,
    },
    connectProduct: {
        params: shopId,
        data: productDataFieldSchemas.pick({
            productId: true,
            optionalPrice: true,
        }),
        authorizer: shopAdminLevel,
    },
    updateProduct: {
        params: shopParamsFieldSchemas.pick({
            shopId: true,
            productId: true,
        }),
        data: productDataFieldSchemas.pick({
            price: true,
            active: true,
        }),
        authorizer: shopAdminLevel,
    },
    readProductsToConnect: {
        params: shopId,
        authorizer: shopAdminLevel,
    },
})

import { productDataFieldSchemas, productParamsFieldSchemas } from './schemas'
import { shopAdminLevel } from '@/services/shop/shop/auth'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { cmsImageContract } from '@/services/cms/images/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

/**
 * The product catalogue across every shop belongs to SHOP_ADMIN. What one shop sells, and at
 * what price, is administered from that shop (see the shop's contract).
 */
const catalogue = Require.permission('SHOP_ADMIN')

/** What a product is, apart from where and at what price it is sold. */
const productFields = productDataFieldSchemas.pick({
    name: true,
    description: true,
    barcode: true,
    suggestedPrice: true,
})

const product = productParamsFieldSchemas.pick({
    productId: true,
})

export const productContract = defineContract('shopProducts', {
    create: {
        data: productFields,
        authorizer: catalogue,
    },
    read: {
        params: product,
        authorizer: catalogue,
    },
    readMany: {
        authorizer: catalogue,
    },
    // The kiosk looks products up by barcode with an API key holding PURCHASE_ADMIN, the
    // permission it charges cards with. An API key has no memberships to pass a shop's level.
    readByBarCode: {
        params: productParamsFieldSchemas.pick({
            barcode: true,
            shopId: true,
        }),
        authorizer: Require.permission('PURCHASE_ADMIN'),
    },
    // A product sold in one shop alone is that shop's to describe, so its admin level may
    // change the name, description and barcode. Sold in several shops, or in none, it is the
    // catalogue's. Needs `{ visibility }`: the admin level of the one shop selling it, or
    // EMPTY_VISIBILITY, which no one passes.
    update: {
        params: product,
        data: productFields,
        authorizer: shopAdminLevel,
    },
    // The photo is part of what the product is, so it is changed by the same people.
    updateCmsImage: cmsImageContract.update.implement({
        implementationParams: product,
        authorizer: cmsImageAuth.updateRule(shopAdminLevel),
    }),
})

import { productAuth } from './auth'
import { productDataFieldSchemas, productParamsFieldSchemas } from './schemas'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { cmsImageContract } from '@/services/cms/images/contract'
import { imageUploadDataSchema } from '@/services/images/subservice/schemas'
import { specialCollectionContract } from '@/services/images/subservice/special/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'
import { checkDoubleLevelVisibility } from '@/auth/visibility/checkVisibility'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'

/**
 * The product catalogue across every shop belongs to SHOP_ADMIN. What one shop sells, and at
 * what price, is administered from that shop (see the shop's contract).
 */
const catalogue = Require.permission('SHOP_ADMIN')

/**
 * A product sold in one shop alone is that shop's to describe, so its admin level may change it too.
 * `visibility` is that shop's, and null where there is no one shop: on the catalogue's pages, and for a
 * product sold in no shop or in several. `soldElsewhere` is whether another shop sells it, or any shop
 * where none is given.
 */
const catalogueOrSoleShop = catalogue.or()
    .custom<{ soldElsewhere: boolean }>(({ soldElsewhere }) => !soldElsewhere, {
        errorMessage: 'Produktet selges også i andre butikker, så det endres fra produktkatalogen.',
    })
    .custom<{ visibility: DoubleLevelVisibilityMatrix | null }>(({ session, visibility }) => (
        visibility && checkDoubleLevelVisibility(session.memberships, visibility, 'ADMIN')
            ? { success: true }
            : { success: false }
    ))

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
    update: {
        params: product,
        data: productFields,
        authorizer: catalogueOrSoleShop,
    },
    // The photo is part of what the product is, so it is changed by the same people.
    updateCmsImage: cmsImageContract.update.implement({
        implementationParams: product,
        authorizer: cmsImageAuth.updateAuthorizer(catalogueOrSoleShop),
    }),
    uploadImage: {
        params: product,
        data: imageUploadDataSchema,
        authorizer: catalogueOrSoleShop,
    },
    imageCollection: specialCollectionContract.implement({ authorizers: productAuth.imageCollection }),
})

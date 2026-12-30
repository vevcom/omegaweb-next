import {
    createProductAction,
    readPageOfImagesInProductImageCollectionAction,
    updateProductAction,
    updateProductCmsImageAction,
    uploadProductImageAction,
} from './actions'
import { productContract } from '@/services/shop/product/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const productCapabilities = defineCapabilities(productContract, {
    create: createProductAction,
    update: updateProductAction,
    updateCmsImage: updateProductCmsImageAction,
    uploadImage: uploadProductImageAction,
    imageCollection: {
        readPageOfImagesInCollection: readPageOfImagesInProductImageCollectionAction,
    },
})

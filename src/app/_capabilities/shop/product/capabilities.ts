import { createProductAction, updateProductAction, updateProductCmsImageAction } from './actions'
import { productContract } from '@/services/shop/product/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const productCapabilities = defineCapabilities(productContract, {
    create: createProductAction,
    update: updateProductAction,
    updateCmsImage: updateProductCmsImageAction,
})

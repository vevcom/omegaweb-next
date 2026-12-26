'use server'
import { productOperations } from '@/services/shop/product/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createProductAction = makeAction(productOperations.create)
export const updateProductAction = makeAction(productOperations.update)
export const updateProductCmsImageAction = makeAction(productOperations.updateCmsImage)

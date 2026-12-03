'use client'
import { Form } from '@/components/Form/Declared/Form'
import { ImageSubSubmitter } from '@/components/Cms/CmsImage/imageSubSubmitter'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'

export const {
    Submitter: CreateProductSubmitter,
    Field: CreateProductField,
    Allowed: CreateProductAllowed,
} = Form.Submitter({
    capability: productCapabilities.create,
})

export const { Submitter: UpdateProductSubmitter, Field: UpdateProductField } = Form.Submitter({
    capability: productCapabilities.update,
})

export const ProductImageSubmitter = ImageSubSubmitter.implement(productCapabilities.updateCmsImage)

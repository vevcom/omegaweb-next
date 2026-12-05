'use client'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'
import { implementCmsImageSubmitter } from '@/components/Cms/CmsImage/CmsImageSubmitter'

export const productImageSubmitter = implementCmsImageSubmitter(productCapabilities.updateCmsImage)

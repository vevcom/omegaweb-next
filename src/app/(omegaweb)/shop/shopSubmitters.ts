'use client'
import { Form } from '@/components/Form/Declared/Form'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'

export const {
    Submitter: UpdateShopProductSubmitter,
    Field: UpdateShopProductField,
    Allowed: UpdateShopProductAllowed,
} = Form.Submitter({
    capability: shopCapabilities.updateProduct,
})

'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cabinProductCapabilities } from '@/capabilities/cabin/product/capabilities'

export const [CreateCabinProductSubmitter, CreateCabinProductField] = Form.Submitter({
    capability: cabinProductCapabilities.create,
})

export const [CreateCabinProductPriceSubmitter, CreateCabinProductPriceField] = Form.Submitter({
    capability: cabinProductCapabilities.createPrice,
})

'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cabinProductCapabilities } from '@/capabilities/cabin/product/capabilities'

export const { Submitter: CreateCabinProductSubmitter, Field: CreateCabinProductField } = Form.Submitter({
    capability: cabinProductCapabilities.create,
})

export const { Submitter: CreateCabinProductPriceSubmitter, Field: CreateCabinProductPriceField } = Form.Submitter({
    capability: cabinProductCapabilities.createPrice,
})

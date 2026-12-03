'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cabinProductCapabilities } from '@/capabilities/cabin/product/capabilities'

export const {
    Submitter: CreateCabinProductSubmitter,
    Field: CreateCabinProductField,
    Allowed: CreateCabinProductAllowed,
} = Form.Submitter({
    capability: cabinProductCapabilities.create,
})

export const {
    Submitter: CreateCabinProductPriceSubmitter,
    Field: CreateCabinProductPriceField,
    Allowed: CreateCabinProductPriceAllowed,
} = Form.Submitter({
    capability: cabinProductCapabilities.createPrice,
})

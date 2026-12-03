'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cabinPricePeriodCapabilities } from '@/capabilities/cabin/pricePeriod/capabilities'
import { cabinReleasePeriodCapabilities } from '@/capabilities/cabin/releasePeriod/capabilities'

export const {
    Submitter: CreateReleasePeriodSubmitter,
    Field: CreateReleasePeriodField,
    Allowed: CreateReleasePeriodAllowed,
} = Form.Submitter({
    capability: cabinReleasePeriodCapabilities.create,
})

export const {
    Submitter: UpdateReleasePeriodSubmitter,
    Field: UpdateReleasePeriodField,
    Allowed: UpdateReleasePeriodAllowed,
} = Form.Submitter({
    capability: cabinReleasePeriodCapabilities.update,
})

export const { Submitter: DestroyReleasePeriodSubmitter } = Form.Submitter({
    capability: cabinReleasePeriodCapabilities.destroy,
})

export const {
    Submitter: CreatePricePeriodSubmitter,
    Field: CreatePricePeriodField,
    Allowed: CreatePricePeriodAllowed,
} = Form.Submitter({
    capability: cabinPricePeriodCapabilities.create,
})

export const {
    Submitter: UpdatePricePeriodSubmitter,
    Field: UpdatePricePeriodField,
    Allowed: UpdatePricePeriodAllowed,
} = Form.Submitter({
    capability: cabinPricePeriodCapabilities.update,
})

export const { Submitter: DestroyPricePeriodSubmitter } = Form.Submitter({
    capability: cabinPricePeriodCapabilities.destroy,
})

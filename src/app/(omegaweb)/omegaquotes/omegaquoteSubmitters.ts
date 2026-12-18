'use client'
import { Form } from '@/components/Form/Declared/Form'
import { omegaquoteCapabilities } from '@/capabilities/omegaquotes/capabilities'

export const {
    Submitter: CreateQuoteSubmitter,
    Field: CreateQuoteField,
    Allowed: CreateQuoteAllowed,
} = Form.Submitter({
    capability: omegaquoteCapabilities.create,
})

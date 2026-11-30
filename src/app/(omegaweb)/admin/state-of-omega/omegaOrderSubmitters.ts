'use client'
import { Form } from '@/components/Form/Declared/Form'
import { omegaOrderCapabilities } from '@/capabilities/omegaOrder/capabilities'

export const { Submitter: CreateOmegaOrderSubmitter } = Form.Submitter({
    capability: omegaOrderCapabilities.create,
})

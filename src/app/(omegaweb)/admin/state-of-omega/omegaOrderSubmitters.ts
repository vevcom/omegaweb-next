'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { omegaOrderCapabilities } from '@/capabilities/omegaOrder/capabilities'

export const CreateOmegaOrderSubmitter = Submitter.fromCapability({
    capability: omegaOrderCapabilities.create,
})

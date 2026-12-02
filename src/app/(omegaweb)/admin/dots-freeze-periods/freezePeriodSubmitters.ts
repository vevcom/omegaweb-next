'use client'
import { Form } from '@/components/Form/Declared/Form'
import { dotFreezePeriodCapabilities } from '@/capabilities/dots/freezePeriods/capabilities'

export const { Submitter: CreateFreezePeriodSubmitter, Field: CreateFreezePeriodField } = Form.Submitter({
    capability: dotFreezePeriodCapabilities.create,
})

export const { Submitter: UpdateFreezePeriodSubmitter, Field: UpdateFreezePeriodField } = Form.Submitter({
    capability: dotFreezePeriodCapabilities.update,
})

export const { Submitter: DestroyFreezePeriodSubmitter } = Form.Submitter({
    capability: dotFreezePeriodCapabilities.destroy,
})

'use client'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { dotFreezePeriodCapabilities } from '@/capabilities/dots/freezePeriods/capabilities'

export const CreateFreezePeriodSubmitter = Submitter.fromCapability({
    capability: dotFreezePeriodCapabilities.create,
}, ({ Field }) => <>
    <Field kind="date" name="start" label={texts.start} />
    <Field kind="date" name="end" label={texts.end} />
    <Field kind="string" name="reason" label={texts.reason} />
</>)

export const UpdateFreezePeriodSubmitter = Submitter.fromCapability({
    capability: dotFreezePeriodCapabilities.update,
}, ({ Field }) => <>
    <Field kind="date" name="start" label={texts.start} />
    <Field kind="date" name="end" label={texts.end} />
    <Field kind="string" name="reason" label={texts.reason} />
</>)

export const DestroyFreezePeriodSubmitter = Submitter.fromCapability({
    capability: dotFreezePeriodCapabilities.destroy,
})

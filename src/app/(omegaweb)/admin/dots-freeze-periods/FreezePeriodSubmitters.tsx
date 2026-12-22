'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { dotFreezePeriodCapabilities } from '@/capabilities/dots/freezePeriods/capabilities'

export const CreateFreezePeriodSubmitter = Submitter.fromCapability({
    capability: dotFreezePeriodCapabilities.create,
}, ({ Field }) => <>
    <Field kind="date" name="start" label="Start" />
    <Field kind="date" name="end" label="Slutt" />
    <Field kind="string" name="reason" label="Grunn" />
</>)

export const UpdateFreezePeriodSubmitter = Submitter.fromCapability({
    capability: dotFreezePeriodCapabilities.update,
}, ({ Field }) => <>
    <Field kind="date" name="start" label="Start" />
    <Field kind="date" name="end" label="Slutt" />
    <Field kind="string" name="reason" label="Grunn" />
</>)

export const DestroyFreezePeriodSubmitter = Submitter.fromCapability({
    capability: dotFreezePeriodCapabilities.destroy,
})

'use client'
import { Form } from '@/components/Form/Declared/Form'
import { dotFreezePeriodCapabilities } from '@/capabilities/dots/freezePeriods/capabilities'

export const CreateFreezePeriodSubmitter = Form.NewSubmitter({
    capability: dotFreezePeriodCapabilities.create,
}, ({ Field }) => <>
    <Field kind="date" name="start" label="Start" />
    <Field kind="date" name="end" label="Slutt" />
    <Field kind="string" name="reason" label="Grunn" />
</>)

export const UpdateFreezePeriodSubmitter = Form.NewSubmitter({
    capability: dotFreezePeriodCapabilities.update,
}, ({ Field }) => <>
    <Field kind="date" name="start" label="Start" />
    <Field kind="date" name="end" label="Slutt" />
    <Field kind="string" name="reason" label="Grunn" />
</>)

export const DestroyFreezePeriodSubmitter = Form.NewSubmitter({
    capability: dotFreezePeriodCapabilities.destroy,
})

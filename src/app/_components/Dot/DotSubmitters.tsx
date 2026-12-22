'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { dotCapabilities } from '@/capabilities/dots/capabilities'

export const CreateDotSubmitter = Submitter.fromCapability({
    capability: dotCapabilities.create,
}, ({ Field }) => <>
    <Field kind="number" name="value" label="Antall prikker" />
    <Field kind="string" name="reason" label="Grunn" />
    <Field kind="hidden" name="userId" label="Bruker" />
</>)

export const UpdateDotSubmitter = Submitter.fromCapability({
    capability: dotCapabilities.update,
}, ({ Field }) => <>
    <Field kind="number" name="value" label="Antall prikker" />
    <Field kind="string" name="reason" label="Grunn" />
</>)

export const DestroyDotSubmitter = Submitter.fromCapability({
    capability: dotCapabilities.destroy,
})

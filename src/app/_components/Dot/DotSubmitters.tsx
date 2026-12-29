'use client'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { dotCapabilities } from '@/capabilities/dots/capabilities'

export const CreateDotSubmitter = Submitter.fromCapability({
    capability: dotCapabilities.create,
}, ({ Field }) => <>
    <Field kind="number" name="value" label={texts.dotCount} />
    <Field kind="string" name="reason" label={texts.reason} />
    <Field kind="hidden" name="userId" label={texts.user} />
</>)

export const UpdateDotSubmitter = Submitter.fromCapability({
    capability: dotCapabilities.update,
}, ({ Field }) => <>
    <Field kind="number" name="value" label={texts.dotCount} />
    <Field kind="string" name="reason" label={texts.reason} />
</>)

export const DestroyDotSubmitter = Submitter.fromCapability({
    capability: dotCapabilities.destroy,
})

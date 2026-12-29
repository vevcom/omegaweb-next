'use client'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventTagCapabilities } from '@/capabilities/events/tags/capabilities'

export const CreateEventTagSubmitter = Submitter.fromCapability({
    capability: eventTagCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label={texts.name} />
    <Field kind="text" name="description" label={texts.description} />
    <Field kind="colour" name="color" label={texts.colour} />
</>)

export const UpdateEventTagSubmitter = Submitter.fromCapability({
    capability: eventTagCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="name" label={texts.name} />
    <Field kind="text" name="description" label={texts.description} />
    <Field kind="colour" name="color" label={texts.colour} />
</>)

export const DestroyEventTagSubmitter = Submitter.fromCapability({ capability: eventTagCapabilities.destroy })

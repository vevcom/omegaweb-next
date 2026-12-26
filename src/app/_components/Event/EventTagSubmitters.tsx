'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventTagCapabilities } from '@/capabilities/events/tags/capabilities'

export const CreateEventTagSubmitter = Submitter.fromCapability({
    capability: eventTagCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="text" name="description" label="Beskrivelse" />
    <Field kind="colour" name="color" label="Farge" />
</>)

export const UpdateEventTagSubmitter = Submitter.fromCapability({
    capability: eventTagCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="text" name="description" label="Beskrivelse" />
    <Field kind="colour" name="color" label="Farge" />
</>)

export const DestroyEventTagSubmitter = Submitter.fromCapability({ capability: eventTagCapabilities.destroy })

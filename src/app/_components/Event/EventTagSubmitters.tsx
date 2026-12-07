'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { eventTagCapabilities } from '@/capabilities/events/tags/capabilities'

export const CreateEventTagSubmitter = Form.Submitter({ capability: eventTagCapabilities.create }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="text" name="description" label="Beskrivelse" />
    <Field kind="colour" name="color" label="Farge" />
</>)

export const UpdateEventTagSubmitter = Form.Submitter({ capability: eventTagCapabilities.update }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="text" name="description" label="Beskrivelse" />
    <Field kind="colour" name="color" label="Farge" />
</>)

export const DestroyEventTagSubmitter = Form.Submitter({ capability: eventTagCapabilities.destroy })

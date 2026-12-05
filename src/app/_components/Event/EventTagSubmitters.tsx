'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventTagCapabilities } from '@/capabilities/events/tags/capabilities'

export const CreateEventTagSubmitter = Form.NewSubmitter({ capability: eventTagCapabilities.create }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="text" name="description" label="Beskrivelse" />
    <Field kind="colour" name="color" label="Farge" />
</>)

export const UpdateEventTagSubmitter = Form.NewSubmitter({ capability: eventTagCapabilities.update }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="text" name="description" label="Beskrivelse" />
    <Field kind="colour" name="color" label="Farge" />
</>)

export const DestroyEventTagSubmitter = Form.NewSubmitter({ capability: eventTagCapabilities.destroy })

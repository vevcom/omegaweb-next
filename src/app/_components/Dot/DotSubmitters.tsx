'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { dotCapabilities } from '@/capabilities/dots/capabilities'

export const CreateDotSubmitter = Form.Submitter({
    capability: dotCapabilities.create,
}, ({ Field }) => <>
    <Field kind="number" name="value" label="Antall prikker" />
    <Field kind="string" name="reason" label="Grunn" />
    <Field kind="hidden" name="userId" label="Bruker" />
</>)

export const UpdateDotSubmitter = Form.Submitter({
    capability: dotCapabilities.update,
}, ({ Field }) => <>
    <Field kind="number" name="value" label="Antall prikker" />
    <Field kind="string" name="reason" label="Grunn" />
</>)

export const DestroyDotSubmitter = Form.Submitter({
    capability: dotCapabilities.destroy,
})

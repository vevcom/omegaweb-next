'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { licenseCapabilities } from '@/capabilities/licenses/capabilities'

export const CreateLicenseSubmitter = Form.Submitter({
    capability: licenseCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="link" label="Lenke" />
</>)

export const UpdateLicenseSubmitter = Form.Submitter({
    capability: licenseCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="link" label="Lenke" />
</>)

export const DestroyLicenseSubmitter = Form.Submitter({
    capability: licenseCapabilities.destroy,
})

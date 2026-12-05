'use client'
import { Form } from '@/components/Form/Declared/Form'
import { licenseCapabilities } from '@/capabilities/licenses/capabilities'

export const CreateLicenseSubmitter = Form.NewSubmitter({
    capability: licenseCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="link" label="Lenke" />
</>)

export const UpdateLicenseSubmitter = Form.NewSubmitter({
    capability: licenseCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="link" label="Lenke" />
</>)

export const DestroyLicenseSubmitter = Form.NewSubmitter({
    capability: licenseCapabilities.destroy,
})

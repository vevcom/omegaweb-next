'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { licenseCapabilities } from '@/capabilities/licenses/capabilities'

export const CreateLicenseSubmitter = Submitter.fromCapability({
    capability: licenseCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="link" label="Lenke" />
</>)

export const UpdateLicenseSubmitter = Submitter.fromCapability({
    capability: licenseCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="link" label="Lenke" />
</>)

export const DestroyLicenseSubmitter = Submitter.fromCapability({
    capability: licenseCapabilities.destroy,
})

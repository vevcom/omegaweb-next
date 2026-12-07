'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import { flairCapabilities } from '@/capabilities/flairs/capabilities'
import type { AppHref } from '@/lib/sites/href'
import type { License } from '@/prisma-generated-pn-types'

type Licenses = { licenses: Pick<License, 'id' | 'name'>[] }

export const CreateFlairSubmitter = Form.Submitter({
    capability: flairCapabilities.create,
}, ({ Field }) => ({ licenses }: Licenses) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="colour" name="color" label="Farge" />
    <Field kind="file" name="imageFile" label="Bilde" />
    <Field kind="string" name="imageAlt" label="Alternativ tekst for bilde" />
    <Field kind="string" name="imageCredit" label="Kreditert" />
    <Field kind="select" name="imageLicenseId" label="Lisens" options={licenseOptions(licenses)} />
</>)

export const UpdateFlairSubmitter = Form.Submitter({
    capability: flairCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="colour" name="color" label="Farge" />
</>)

export const UpdateFlairImageSubmitter = Form.Submitter({
    capability: flairCapabilities.updateImage,
}, ({ Field }) => ({ licenses }: Licenses) => <>
    <Field kind="string" name="imageName" label="Navn" />
    <Field kind="string" name="imageAlt" label="Alternativ tekst" />
    <Field kind="string" name="imageCredit" label="Kreditert" />
    <Field kind="select" name="imageLicenseId" label="Lisens" options={licenseOptions(licenses)} />
    <Field kind="file" name="imageFile" label="Fil" />
</>)

export const DestroyFlairSubmitter = Form.Submitter({
    capability: flairCapabilities.destroy,
    navigateOnSuccess: (saved, flairsHref: AppHref) => flairsHref,
})

export const AssignFlairSubmitter = Form.Submitter({
    capability: flairCapabilities.assignToUser,
})

export const UnAssignFlairSubmitter = Form.Submitter({
    capability: flairCapabilities.unAssignToUser,
})

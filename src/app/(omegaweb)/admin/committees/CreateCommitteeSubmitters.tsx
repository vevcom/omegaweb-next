'use client'
import { Form } from '@/components/Form/Declared/Form'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import type { licenseOptions } from '@/components/LicenseChooser/licenseOptions'

export const CreateCommitteeSubmitter = Form.NewSubmitter(
    { capability: committeeCapabilities.create },
    ({ Field }) => ({ licenses }: { licenses: ReturnType<typeof licenseOptions> }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="shortName" label="Kortnavn" />
        <Field kind="file" name="imageFile" label="Logo" />
        <Field kind="string" name="imageAlt" label="Alternativ tekst for logo" />
        <Field kind="string" name="imageCredit" label="Kreditert" />
        <Field kind="select" name="imageLicenseId" label="Lisens" options={licenses} />
    </>,
)

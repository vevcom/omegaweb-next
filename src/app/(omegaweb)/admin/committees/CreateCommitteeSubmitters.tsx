'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

export const CreateCommitteeSubmitter = Submitter.fromCapability(
    { capability: committeeCapabilities.create },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="shortName" label="Kortnavn" />
        <Field kind="file" name="imageFile" label="Logo" />
        <Field kind="string" name="imageAlt" label="Alternativ tekst for logo" />
        <Field kind="string" name="imageCredit" label="Kreditert" />
        <Field kind="license" name="imageLicenseId" label="Lisens" />
    </>,
)

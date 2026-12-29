'use client'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

export const CreateCommitteeSubmitter = Submitter.fromCapability(
    { capability: committeeCapabilities.create },
    ({ Field }) => <>
        <Field kind="string" name="name" label={texts.name} />
        <Field kind="string" name="shortName" label={texts.shortName} />
        <Field kind="file" name="imageFile" label={texts.logo} />
        <Field kind="string" name="imageAlt" label={texts.logoAlt} />
        <Field kind="string" name="imageCredit" label={texts.credit} />
        <Field kind="license" name="imageLicenseId" label={texts.license} />
    </>,
)

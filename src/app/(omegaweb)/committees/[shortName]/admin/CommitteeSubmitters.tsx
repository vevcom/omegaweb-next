'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'
import type { licenseOptions } from '@/components/LicenseChooser/licenseOptions'

export const UpdateCommitteeSubmitter = Submitter.fromCapability(
    {
        capability: committeeCapabilities.update,
        // The page lives under the short name, so a new one moves it.
        navigateOnSuccess: (saved, committeesHref: AppHref, committee) => appHref(
            `${committeesHref}/${encodeURIComponent(committee.shortName)}/admin`
        ),
    },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="shortName" label="Kortnavn" />
    </>,
)

export const UpdateCommitteeLogoSubmitter = Submitter.fromCapability(
    { capability: committeeCapabilities.updateLogo },
    ({ Field }) => ({ licenses }: { licenses: ReturnType<typeof licenseOptions> }) => <>
        <Field kind="string" name="imageName" label="Navn" />
        <Field kind="string" name="imageAlt" label="Alternativ tekst" />
        <Field kind="string" name="imageCredit" label="Kreditert" />
        <Field kind="select" name="imageLicenseId" label="Lisens" options={licenses} />
        <Field kind="file" name="imageFile" label="Fil" />
    </>,
)

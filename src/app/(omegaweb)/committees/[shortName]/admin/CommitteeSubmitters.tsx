'use client'
import ImageUploadFields from '@/components/Image/ImageUploadFields'
import { Submitter } from '@/components/Submitter/Submitter'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'

export const UpdateCommitteeSubmitter = Submitter.fromCapability(
    {
        capability: committeeCapabilities.update,
        // The page lives under the short name, so a new one moves it.
        navigateOnSuccess: (saved, navigateWith, committee) => committeeRoutes.committee(committee).admin.href,
    },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="shortName" label="Kortnavn" />
    </>,
)

export const UpdateCommitteeLogoSubmitter = Submitter.fromCapability(
    { capability: committeeCapabilities.updateLogo },
    members => <ImageUploadFields members={members} />,
)

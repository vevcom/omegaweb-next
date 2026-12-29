'use client'
import { texts } from './texts'
import ImageUploadFields from '@/components/Image/ImageUploadFields'
import { Submitter } from '@/components/Submitter/Submitter'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { appHref } from '@/lib/sites/href'

export const UpdateCommitteeSubmitter = Submitter.fromCapability(
    {
        capability: committeeCapabilities.update,
        // The page lives under the short name, so a new one moves it.
        navigateOnSuccess: (saved, navigateWith, committee) => appHref(
            `/committees/${encodeURIComponent(committee.shortName)}/admin`
        ),
    },
    ({ Field }) => <>
        <Field kind="string" name="name" label={texts.name} />
        <Field kind="string" name="shortName" label={texts.shortName} />
    </>,
)

export const UpdateCommitteeLogoSubmitter = Submitter.fromCapability(
    { capability: committeeCapabilities.updateLogo },
    members => <ImageUploadFields members={members} />,
)

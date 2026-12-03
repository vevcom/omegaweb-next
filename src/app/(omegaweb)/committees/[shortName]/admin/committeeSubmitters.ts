'use client'
import { Form } from '@/components/Form/Declared/Form'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: UpdateCommitteeSubmitter,
    Field: UpdateCommitteeField,
    Allowed: UpdateCommitteeAllowed,
} = Form.Submitter({
    capability: committeeCapabilities.update,
    // The page lives under the short name, so a new one moves it.
    navigateOnSuccess: (saved, committeesHref: AppHref, committee) => appHref(
        `${committeesHref}/${encodeURIComponent(committee.shortName)}/admin`
    ),
})

export const { Submitter: UpdateCommitteeLogoSubmitter, Field: UpdateCommitteeLogoField } = Form.Submitter({
    capability: committeeCapabilities.updateLogo,
})

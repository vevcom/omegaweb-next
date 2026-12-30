'use client'
import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import { revueYearRoutes } from '@/app/(revue)/revue/[year]/routes'
import { Submitter } from '@/components/Submitter/Submitter'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'
import type { AppHref } from '@/lib/sites/href'

/** Where a revue group is shown after it is made or renamed: in the revue of the year, or on its admin page. */
export type RevueGroupShownIn = { year: number } | 'admin'

export const CreateRevueSubGroupSubmitter = Submitter.fromCapability(
    {
        capability: revueGroupCapabilities.create,
        member: { type: 'REVUE_SUB_GROUP' },
        navigateOnSuccess: (saved, shownIn: RevueGroupShownIn, group) => revueGroupHref(shownIn, group),
    },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const CreateCommitteeRevueGroupSubmitter = Submitter.fromCapability(
    {
        capability: revueGroupCapabilities.create,
        member: { type: 'COMMITTEE' },
        navigateOnSuccess: (saved, shownIn: RevueGroupShownIn, group) => revueGroupHref(shownIn, group),
    },
    ({ Field }) => ({ committees }: { committees: { id: number, name: string }[] }) => <>
        <Field
            kind="select"
            name="committeeId"
            label="Komité"
            options={committees.map(committee => ({ value: committee.id, label: committee.name }))}
        />
        <Field kind="string" name="name" label="Navn på revysiden" />
    </>,
)

export const UpdateRevueGroupSubmitter = Submitter.fromCapability(
    {
        capability: revueGroupCapabilities.update,
        navigateOnSuccess: (saved, shownIn: RevueGroupShownIn, group) => revueGroupHref(shownIn, group),
    },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const DestroyRevueGroupSubmitter = Submitter.fromCapability({
    capability: revueGroupCapabilities.destroy,
    navigateOnSuccess: (saved, afterDestroy: AppHref) => afterDestroy,
})

function revueGroupHref(shownIn: RevueGroupShownIn, group: { name: string }) {
    return shownIn === 'admin' ? revueAdminRoutes.groups.group(group).href : revueYearRoutes.revue(shownIn).group(group).href
}

import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import RevueGroupMetaForms from '@/app/(revue)/_components/RevueGroupMetaForms'
import type { RevueGroupType } from '@/prisma-generated-pn-types'

type PropTypes = {
    group: { id: number, name: string, type: RevueGroupType },
    pensioned: boolean,
}

/** The rename and delete of a group on its admin page, which follow the group to its new address or to the list. */
export default function RevueGroupAdminForms({ group, pensioned }: PropTypes) {
    return (
        <RevueGroupMetaForms
            group={group}
            pensioned={pensioned}
            shownIn="admin"
            hrefAfterDestroy={revueAdminRoutes.groups.href}
        />
    )
}

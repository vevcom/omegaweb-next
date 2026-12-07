import { revueAdminLinks } from '@/app/(revue)/revue/(static-theme)/admin/links'
import RevueGroupMetaForms from '@/app/(revue)/_components/RevueGroupMetaForms'
import { UpdateRevueGroupSubmitter } from '@/app/(revue)/_components/RevueGroupSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { RevueGroupType } from '@/prisma-generated-pn-types'

type PropTypes = {
    group: { id: number, name: string, type: RevueGroupType },
    pensioned: boolean,
    className: string,
}

/**
 * The rename and delete of a group on its admin page, which follow the group to its new address or to the list, in
 * a section shown to those who may rename it.
 */
export default function RevueGroupAdminForms({ group, pensioned, className }: PropTypes) {
    return (
        <Form.Allowed submitter={Form.bind(UpdateRevueGroupSubmitter, { authorizerData: { pensioned } })}>
            <section className={className}>
                <RevueGroupMetaForms
                    group={group}
                    pensioned={pensioned}
                    shownIn="admin"
                    hrefAfterDestroy={revueAdminLinks.groups()}
                />
            </section>
        </Form.Allowed>
    )
}

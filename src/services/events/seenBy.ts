import '@ow-server-only'
import { passedBy } from '@/auth/visibility/passedBy'
import { and, or } from '@prisma/orm-postgres/orm-client'
import type { EventViewer } from './types'
import type { FieldsOf } from '@/prisma/types'

/** The events the viewer may see, for Prisma 8 as `eventsSeenBy` is for Prisma 7. */
export const seenBy = ({ memberships, userId, companyId }: EventViewer) => (event: FieldsOf<'Event'>) => {
    const passes = passedBy(memberships)
    return or(
        event.visibilityAdmin.some(passes),
        ...(userId === null ? [] : [and(
            event.published.eq(false),
            event.createdById.eq(userId),
            event.visibilityAdmin.some(hasNoAdministrators),
        )]),
        ...(companyId === null ? [] : [event.companyId.eq(companyId)]),
        and(event.published.eq(true), event.canBeViewedBy.eq('ALL')),
        and(
            event.published.eq(true),
            event.variants.some(variant => variant.quotas.some(quota => quota.visibility.some(passes))),
        ),
    )
}

function hasNoAdministrators({ requirements }: FieldsOf<'Visibility'>) {
    return or(requirements.none(), requirements.some(({ conditions }) => conditions.none()))
}

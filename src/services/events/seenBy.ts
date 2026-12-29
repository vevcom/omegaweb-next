import '@ow-server-only'
import { passedBy } from '@/auth/visibility/passedBy'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { and, or } from '@prisma/orm-postgres/orm-client'
import type { EventViewer } from './types'
import type { FieldsOf } from '@/prisma/types'

/** The events the viewer administrates: the same authorizer as `eventAdminLevel` but for EVENT_ADMIN. */
export const administeredBy = ({ memberships, userId }: EventViewer) => (event: FieldsOf<'Event'>) => or(
    event.visibilityAdmin.some(passedBy(memberships)),
    ...(userId === null ? [] : [and(
        event.published.eq(false),
        event.createdById.eq(userId),
        event.visibilityAdmin.some(hasNoAdministrators),
    )]),
)

/** The events the viewer may see: the same authorizer as `canSeeEvent` but for EVENT_ADMIN, as a condition on events. */
export const seenBy = (viewer: EventViewer) => (event: FieldsOf<'Event'>) => or(
    administeredBy(viewer)(event),
    ...(viewer.companyId === null ? [] : [event.companyId.eq(viewer.companyId)]),
    and(event.published.eq(true), event.canBeViewedBy.eq('ALL')),
    and(
        event.published.eq(true),
        event.variants.some(variant => variant.quotas.some(quota => quota.visibility.some(passedBy(viewer.memberships)))),
    ),
)

/**
 * Narrows events to those the viewer may see. Null is EVENT_ADMIN and undefined an internal call, which are given them
 * all. It is given `viewer?.seenBy`, which does not compile where the authorizer hands over no viewer.
 */
export const withSeenBy = (viewer: EventViewer | null | undefined) => prisma8Of(root).orm.public.Event
    .fragment(events => (viewer ? events.where(seenBy(viewer)) : events))

function hasNoAdministrators({ requirements }: FieldsOf<'Visibility'>) {
    return or(requirements.none(), requirements.some(({ conditions }) => conditions.none()))
}

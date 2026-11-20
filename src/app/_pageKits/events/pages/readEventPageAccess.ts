import { eventServerCapabilities } from '@/capabilities/events/serverCapabilities'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { withFallback } from '@/app/ServerPage'
import type { EventAccess, EventDetailed } from '@/services/events/types'

/**
 * What the authorizers of an event are given on a page of it, read from the event the page shows. The admin
 * visibility is known when the session may read it.
 */
export async function readEventPageAccess(event: EventDetailed) {
    // Readable by those who may see the event; the fallback denies everyone but EVENT_ADMIN and a draft's creator.
    const adminVisibility = await withFallback(
        eventServerCapabilities.adminVisibility({ implementationParams: { id: event.id } }),
        null
    )
    const access: EventAccess = {
        published: event.published,
        canBeViewedBy: event.canBeViewedBy,
        adminVisibility: adminVisibility ?? EMPTY_VISIBILITY.adminLevel,
        creatorId: event.createdById,
        quotaVisibilities: event.variants.flatMap(variant => variant.quotas.map(quota => quota.visibility)),
        companyId: event.companyId,
    }
    return { access, adminVisibilityKnown: adminVisibility !== null }
}

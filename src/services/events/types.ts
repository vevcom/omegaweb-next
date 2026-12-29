import type { eventFieldsToExpose } from './constants'
import type { eventOperations } from './operations'
import type { withCompanyFields, withLinkedFields, withQuotaFields, withVariantFields } from './withShownFields'
import type { ExpandedCmsImage } from '@/cms/images/types'
import type { MembershipFiltered } from '@/services/groups/types'
import type { VisibilityMatrix } from '@/services/visibility/types'
import type { RowOf } from '@/prisma/types'
import type { Company, Event, EventCanView, EventTag } from '@/prisma-generated-pn-types'

/** What the authorizers of events need to know about one event; see `readEventAccess`. */
export type EventAccess = {
    published: boolean,
    canBeViewedBy: EventCanView,
    adminVisibility: VisibilityMatrix,
    creatorId: number | null,
    quotaVisibilities: VisibilityMatrix[],
    companyId: number | null,
}

/** Who asks for events, as far as which ones they may see depends on it. */
export type EventViewer = {
    memberships: MembershipFiltered[],
    userId: number | null,
    companyId: number | null,
}

/** What an authorizer hands an operation that gives only events the viewer sees. Null is EVENT_ADMIN, who sees them all. */
export type SeenBy = { seenBy: EventViewer | null }

/** As `SeenBy`, for one that gives only events the viewer administrates. */
export type AdministeredBy = { administeredBy: EventViewer | null }

/**
 * The event linked to another, as `eventOperations.readLinked` gives it. It takes registration when
 * a quota of it has places.
 */
export type LinkedEvent = Omit<RowOf<typeof withLinkedFields>, 'variants'> & {
    takesRegistration: boolean,
}

/** An event as it is offered to link another to. */
export type LinkableEvent = Pick<Event, 'id' | 'name' | 'eventStart' | 'published'> & {
    company: Pick<Company, 'name'> | null,
}

export type EventQuotaSummary = Omit<RowOf<typeof withQuotaFields>, 'registrations'> & {
    numOfRegistrations: number,
}

/** A variant with what its quotas add up to. It takes registration when a quota of it has places. */
export type EventVariantSummary = Omit<RowOf<typeof withVariantFields>, 'waitingListRegistrations'> & {
    quotas: EventQuotaSummary[],
    takesRegistration: boolean,
    places: number,
    numOfRegistrations: number,
    numOnWaitingList: number,
}

/**
 * An event with what its variants add up to: it takes registration when one of them does, its
 * places and registrations are their sums, and its registration period spans theirs.
 */
export type EventFiltered = Pick<Event, typeof eventFieldsToExpose[number]> & {
    variants: EventVariantSummary[],
    takesRegistration: boolean,
    takesPayment: boolean,
    places: number,
    numOfRegistrations: number,
    numOnWaitingList: number,
    registrationStart: Date | null,
    registrationEnd: Date | null,
}

export type EventExpanded = EventFiltered & {
    coverImage: Pick<ExpandedCmsImage, 'image'>
    company: RowOf<typeof withCompanyFields> | null,
    tags: EventTag[],
}

/** An event as its own page reads it, with all there is to it. See `eventOperations.read`. */
export type EventDetailed = Awaited<ReturnType<typeof eventOperations.read>>

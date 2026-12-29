import { Require } from '@/auth/authorizer/Require'
import { visibilityFilter } from '@/auth/visibility/visibilityFilter'
import { canReadCompanies } from '@/services/careers/companies/auth'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { EventCanView, Prisma } from '@/prisma-generated-pn-types'
import type { VisibilityMatrix } from '@/services/visibility/types'
import type { AdministeredBy, EventAccess, EventViewer, SeenBy } from './types'

/**
 * Whether no one administrates an event but those with EVENT_ADMIN: it has no requirements, or one
 * without conditions, which passes no one.
 */
export function hasNoAdministrators(adminVisibility: VisibilityMatrix) {
    return adminVisibility.requirements.length === 0
        || adminVisibility.requirements.some(requirement => requirement.conditions.length === 0)
}

/** Whether the event is a draft its creator holds, which is one no one administrates. */
export function creatorHoldsDraft(
    { published, creatorId, adminVisibility }: Pick<EventAccess, 'published' | 'creatorId' | 'adminVisibility'>,
) {
    return !published && creatorId !== null && hasNoAdministrators(adminVisibility)
}

/**
 * The admin visibility of an event decides who may change it, its quotas and its registrations.
 * EVENT_ADMIN bypasses it for every event. The creator holds a draft while no one administrates it,
 * as with one made from just a name, and a host chosen later takes over at once. Needs
 * `{ adminVisibility, published, creatorId }` supplied via `.data()`.
 */
const isCreatorOfDraft = Require.custom<{ published: boolean, creatorId: number | null, adminVisibility: VisibilityMatrix }>(
    ({ session, ...draft }) => creatorHoldsDraft(draft) && session.user?.id === draft.creatorId
)

export const eventAdminLevel = Require.anyOf(
    Require.permission('EVENT_ADMIN'),
    Require.visibility({ key: 'adminVisibility' }),
    isCreatorOfDraft,
)

/**
 * Passes when the event's `published` flag, supplied via `.data()`, is `expected`. It fails
 * without a message of its own: it only picks which authorizer rule applies, and the message of the one
 * that was checked is the one worth reporting.
 */
export const isPublished = (expected: boolean) => Require.custom<{ published: boolean }>(
    ({ published }) => (published === expected ? { success: true } : { success: false })
)

/**
 * Passes when the event is published and marked as viewable by all, so that no visibility is
 * checked. Needs `{ published, canBeViewedBy }` supplied via `.data()`. Like `isPublished`, it fails
 * without a message of its own.
 */
const isViewableByAll = Require.custom<{ published: boolean, canBeViewedBy: EventCanView }>(
    ({ published, canBeViewedBy }) => (published && canBeViewedBy === 'ALL' ? { success: true } : { success: false })
)

/**
 * Who may see an event: everyone when it is published and viewable by all, those who administrate
 * it, the users of its company, and, once published, anyone passing the visibility of one of its
 * quotas. A draft is its administrators' and its company's alone. The authorizers that build on
 * this one for more than reading also require a user, so a company user only reads. Needs
 * `EventAccess` (see types.ts) supplied via `.data()`.
 */
export const canSeeEvent = Require.anyOf(
    isViewableByAll,
    eventAdminLevel,
    // No message of its own, which would be joined to every refusal, also of an event without a company.
    Require.companyMember({ errorMessage: '' }),
    isPublished(true).anyVisibility({ key: 'quotaVisibilities' }),
)

/**
 * The same authorizer rule as `canSeeEvent`, as the visibilities that show the event, any one of which is
 * enough. Those with EVENT_ADMIN see it besides, so do the users of its company, and so does the
 * creator while `creatorHoldsDraft`.
 */
export function visibilitiesShowingEvent(
    { published, canBeViewedBy, adminVisibility, quotaVisibilities }: EventAccess,
): VisibilityMatrix[] {
    if (published && canBeViewedBy === 'ALL') return [{ requirements: [] }]
    return [adminVisibility, ...(published ? quotaVisibilities : [])]
}

/**
 * Passes when a write puts no company on the event but the one it has, as keeping or clearing it
 * does. Needs `{ setsCompany }` supplied via `.data()`. Like `isPublished`, it fails without a
 * message of its own.
 */
const keepsCompany = Require.custom<{ setsCompany: boolean }>(
    ({ setsCompany }) => (setsCompany ? { success: false } : { success: true })
)

/** Putting a company on an event takes the right to read the companies, on top of the write's own authorizer. */
export const mayPutCompany = Require.anyOf(keepsCompany, canReadCompanies)

/**
 * Linking an event to another takes administrating the linked event, on top
 * of the write's own authorizer, since no other event can be linked to that one after. Clearing
 * the link takes no more. Needs `{ linksEvent }` supplied via `.data()`: the `EventAccess` of
 * the linked event a write names, or null when it names none.
 */
export const mayLinkEvent = Require.custom<{ linksEvent: EventAccess | null }>(
    ({ session, linksEvent }) => linksEvent === null
        || eventAdminLevel.data(linksEvent).auth(session).authorized,
    { errorMessage: 'Du kan bare koble til en bedriftspresentasjon du administrerer.' },
)

/**
 * The data of the authorizer that saves the setup, before anything is picked that `mayPutCompany`
 * or `mayLinkEvent` ask more for. The server reads them from what is saved.
 */
export function withNothingPicked(access: EventAccess) {
    return { ...access, setsCompany: false, linksEvent: null }
}

/** `hasNoAdministrators` as a where clause on a visibility. */
const noAdministrators: Prisma.VisibilityWhereInput = {
    OR: [{ requirements: { none: {} } }, { requirements: { some: { conditions: { none: {} } } } }],
}

/** The same authorizer as `eventAdminLevel` but for EVENT_ADMIN, as a where clause on events. */
function eventsAdministeredBy(session: SessionMaybeUser): Prisma.EventWhereInput[] {
    return [
        { visibilityAdmin: visibilityFilter(session.memberships) },
        ...(session.user ? [{ published: false, createdById: session.user.id, visibilityAdmin: noAdministrators }] : []),
    ]
}

/** Who is asking, for the filter of an authorizer. The operation makes the condition with `seenBy` or `administeredBy`. */
export const eventViewer = (session: SessionMaybeUser): EventViewer => ({
    memberships: session.memberships,
    userId: session.user?.id ?? null,
    companyId: session.companyUser?.company.id ?? null,
})

/** The same authorizer as `canSeeEvent`, as a where clause on events. `seenBy` is the same for Prisma 8. */
export function eventsSeenBy(session: SessionMaybeUser): Prisma.EventWhereInput {
    const passes = visibilityFilter(session.memberships)
    return {
        OR: [
            ...eventsAdministeredBy(session),
            ...(session.companyUser ? [{ companyId: session.companyUser.company.id }] : []),
            { published: true, canBeViewedBy: 'ALL' },
            { published: true, variants: { some: { quotas: { some: { visibility: passes } } } } },
        ],
    }
}

/** The viewer, or none for EVENT_ADMIN, who sees and administrates every event. */
const viewerButEventAdmin = (session: SessionMaybeUser) => (
    session.permissions.includes('EVENT_ADMIN') ? null : eventViewer(session)
)

/**
 * Lets everyone in and always hands the operation who must see the events it gives, for `seenBy`. An
 * entry about one event that says something of the event linked to it gives its own authorizer in the `allOf`.
 */
export const visibleEvents = Require.filter(({ session }): SeenBy => ({ seenBy: viewerButEventAdmin(session) }))

/** As `visibleEvents`, with who must administrate the events, for `administeredBy`. */
export const administeredEvents = Require.filter(
    ({ session }): AdministeredBy => ({ administeredBy: viewerButEventAdmin(session) })
)

/**
 * Lets everyone in with a filter of the events the session may see, for Prisma 7 as `visibleEvents`
 * is for Prisma 8. The entry's own authorizer goes in its `allOf`. EVENT_ADMIN sees them all.
 */
export const withEventsSeen = Require.filter(({ session }): Prisma.EventWhereInput => (
    session.permissions.includes('EVENT_ADMIN') ? {} : eventsSeenBy(session)
))

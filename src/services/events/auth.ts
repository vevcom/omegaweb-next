import { Require } from '@/auth/authorizer/Require'
import { visibilityFilter } from '@/auth/visibility/visibilityFilter'
import { canReadCompanies } from '@/services/careers/companies/auth'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { EventCanView, Prisma } from '@/prisma-generated-pn-types'
import type { VisibilityMatrix } from '@/services/visibility/types'
import type { EventAccess } from './types'

/** A message would be joined to every refusal, also that of an event without a company. */
const NO_MESSAGE = ''

export function hasNoAdministrators({ requirements }: VisibilityMatrix) {
    const passesNoOne = ({ conditions }: VisibilityMatrix['requirements'][number]) => conditions.length === 0
    return requirements.length === 0 || requirements.some(passesNoOne)
}

export function creatorHoldsDraft(
    { published, creatorId, adminVisibility }: Pick<EventAccess, 'published' | 'creatorId' | 'adminVisibility'>,
) {
    return !published && creatorId !== null && hasNoAdministrators(adminVisibility)
}

const isCreatorOfDraft = Require.custom<{ published: boolean, creatorId: number | null, adminVisibility: VisibilityMatrix }>(
    ({ session, ...draft }) => creatorHoldsDraft(draft) && session.user?.id === draft.creatorId
)

export const eventAdminLevel = Require.anyOf(
    Require.permission('EVENT_ADMIN'),
    Require.visibility({ key: 'adminVisibility' }),
    isCreatorOfDraft,
)

export const isPublished = (expected: boolean) => requireSilently<{ published: boolean }>(
    ({ published }) => published === expected
)

const isViewableByAll = requireSilently<{ published: boolean, canBeViewedBy: EventCanView }>(
    ({ published, canBeViewedBy }) => published && canBeViewedBy === 'ALL'
)

export const canSeeEvent = Require.anyOf(
    isViewableByAll,
    eventAdminLevel,
    Require.companyMember({ errorMessage: NO_MESSAGE }),
    isPublished(true).anyVisibility({ key: 'quotaVisibilities' }),
)

/** What `canSeeEvent` asks of the visibilities, any one of which is enough. */
export function visibilitiesShowingEvent(
    { published, canBeViewedBy, adminVisibility, quotaVisibilities }: EventAccess,
): VisibilityMatrix[] {
    if (published && canBeViewedBy === 'ALL') return [{ requirements: [] }]
    return [adminVisibility, ...(published ? quotaVisibilities : [])]
}

const keepsCompany = requireSilently<{ setsCompany: boolean }>(({ setsCompany }) => !setsCompany)

export const mayPutCompany = Require.anyOf(keepsCompany, canReadCompanies)

export const mayLinkEvent = Require.custom<{ linksEvent: EventAccess | null }>(
    ({ session, linksEvent }) => linksEvent === null
        || eventAdminLevel.data(linksEvent).auth(session).authorized,
    { errorMessage: 'Du kan bare koble til en bedriftspresentasjon du administrerer.' },
)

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

/** The same authorizer as `canSeeEvent`, as a where clause on events. */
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

export const visibleEvents = Require.permission('EVENT_ADMIN').or().filter(({ session }) => eventsSeenBy(session))

export const administeredEvents = Require.permission('EVENT_ADMIN').or()
    .filter(({ session }) => ({ OR: eventsAdministeredBy(session) }))

/** Refuses no one, so the entry's own authorizer goes in its `allOf`. */
export const withEventsSeen = Require.filter(({ session }): Prisma.EventWhereInput => (
    session.permissions.includes('EVENT_ADMIN') ? {} : eventsSeenBy(session)
))

/** For a check that only chooses which authorizer applies: the message worth reporting is that of the one chosen. */
function requireSilently<Data extends object>(holds: (data: Data) => boolean) {
    return Require.custom<Data>(data => (holds(data) ? { success: true } : { success: false }))
}

import '@ow-server-only'
import { linkedEventSelection } from './constants'
import { eventInternalContract } from './contract'
import { passesVisibilityWhere } from '@/auth/visibility/passesVisibilityWhere'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { ServiceError } from '@/services/error'
import { defineSubOperation } from '@/services/serviceOperation'
import { toMatrix, visibilityIncluder } from '@/services/visibility/implement'
import { withRequirements } from '@/services/visibility/withRequirements'
import type { EventAccess, LinkedEvent } from './types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { EventCanView, Prisma } from '@/prisma-generated-pn-types'

/** Reads what the authorizers of events need to know about an event. */
export const readEventAccess = defineSubOperation(eventInternalContract.readAccess, {
    read: true,
    operation: async ({ prisma, params }): Promise<EventAccess> => {
        const row = await prisma8Of(prisma).orm.public.Event
            .whereUnique({ id: params.id })
            .select('published', 'canBeViewedBy', 'createdById', 'companyId')
            .include('visibilityAdmin', visibilityAdmin => visibilityAdmin.with(withRequirements))
            .include('variants', variants => variants
                .select('id')
                .include('quotas', quotas => quotas
                    .select('id')
                    .include('visibility', visibility => visibility.with(withRequirements))))
            .firstOrThrow()
        const event = linked('Event', row)
        return {
            published: event.published,
            canBeViewedBy: event.canBeViewedBy,
            adminVisibility: toMatrix(event.visibilityAdmin),
            creatorId: event.createdById,
            quotaVisibilities: event.variants.flatMap(variant => variant.quotas.map(quota => toMatrix(quota.visibility))),
            companyId: event.companyId,
        }
    },
})

/**
 * Whether a write of `companyId` puts a company on the event other than the one it has, for the
 * authorizers that write it. A new event, without `eventId`, has none.
 */
export async function setsCompany(
    prisma: PrismaPossibleTransaction<false>,
    companyId: number | null | undefined,
    eventId?: number,
): Promise<boolean> {
    if (companyId === null || companyId === undefined) return false
    if (eventId === undefined) return true
    const event = await prisma8Of(prisma).orm.public.Event.whereUnique({ id: eventId }).select('companyId').firstOrThrow()
    return event.companyId !== companyId
}

/**
 * The `EventAccess` of the event a write of `linkedEventId` names, for the
 * authorizer of saving the setup. Null when the write leaves the link or clears it. The one linked
 * already counts too, so that which one is linked cannot be found by sending ids as kept.
 */
export async function linksEvent(
    prisma: PrismaPossibleTransaction<false>,
    linkedEventId: number | null | undefined,
): Promise<EventAccess | null> {
    if (linkedEventId === null || linkedEventId === undefined) return null
    return await readEventAccess.internalCall({ prisma, params: { id: linkedEventId } })
}

/** The one event found, as an event shows the one linked to it, or null. */
export async function readLinkedEvent(
    prisma: PrismaPossibleTransaction<false>,
    where: Prisma.EventWhereInput,
): Promise<LinkedEvent | null> {
    const event = await prisma.event.findFirst({ where, select: linkedEventSelection })
    if (!event) return null
    const { variants, ...shown } = event
    return { ...shown, takesRegistration: variants.some(variant => variant.quotas.some(quota => quota.places > 0)) }
}

/** Reads what the authorizers of events need to know about the event a variant belongs to. */
export async function readEventAccessOfVariant(prisma: PrismaPossibleTransaction<false>, variantId: number) {
    const { eventId } = await prisma8Of(prisma).orm.public.EventVariant
        .whereUnique({ id: variantId })
        .select('eventId')
        .firstOrThrow()
    return await readEventAccess.internalCall({ prisma, params: { id: eventId } })
}

/** The event a quota belongs to, through its variant. */
export async function readEventIdOfQuota(prisma: PrismaPossibleTransaction<false>, quotaId: number): Promise<number> {
    const quota = await prisma8Of(prisma).orm.public.EventQuota
        .whereUnique({ id: quotaId })
        .select('id')
        .include('variant', variant => variant.select('eventId'))
        .firstOrThrow()
    return linked('EventQuota', quota).variant.eventId
}

/**
 * An event seen only by those who can register is seen through its quotas, so without any it is
 * seen by nobody but its administrators. A quota without places will do, which is how an event
 * for members only, without registration, is kept visible. Refused once the event is published,
 * or is about to be; a draft is still being set up.
 */
export async function assertSeenThroughQuotas(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    state?: { published: boolean },
) {
    const event = await prisma8Of(prisma).orm.public.Event
        .whereUnique({ id: eventId })
        .select('published', 'canBeViewedBy')
        .include('variants', variants => variants.select('id').include('quotas', quotas => quotas.count()))
        .firstOrThrow()
    if (!(state?.published ?? event.published) || event.canBeViewedBy !== 'CAN_REGISTER') return
    if (event.variants.every(({ quotas }) => quotas === 0)) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Arrangementet er bare synlig for dem som kan melde seg på, så det må ha minst én kvote. '
            + 'En kvote uten plasser holder.'
        )
    }
}

/** What `whoCanRegisterWhere` reads of an event: its quotas with their visibilities. */
export const whoCanRegisterSelection = {
    canBeViewedBy: true,
    variants: { select: { quotas: { select: { visibility: { include: visibilityIncluder } } } } },
} as const satisfies Prisma.EventSelect

/**
 * The users who may register for the event, as a filter: those passing a quota. An event without
 * quotas is open to everyone when it is for all, and to nobody otherwise, since nobody but its
 * administrators sees it then.
 */
export function whoCanRegisterWhere(event: {
    canBeViewedBy: EventCanView,
    variants: { quotas: { visibility: Parameters<typeof passesVisibilityWhere>[0] }[] }[],
}): Prisma.UserWhereInput {
    const quotas = event.variants.flatMap(variant => variant.quotas)
    if (quotas.length === 0) return event.canBeViewedBy === 'ALL' ? {} : { id: { in: [] } }
    return { OR: quotas.map(quota => passesVisibilityWhere(quota.visibility)) }
}

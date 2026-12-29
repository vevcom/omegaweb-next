import { activeMembersOf } from './utils'
import { variantSetupsOf } from '@/services/events/setupDraft'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { QuotaSetup, VariantSetup } from '@/services/events/setupDraft'
import type { VisibilityRequirement } from '@/services/visibility/types'

/**
 * Saves the variants and quotas of an event the way its form does: all of them as they are, with
 * the change made to them. The session given saves, and no one in particular when it is left out.
 */
export async function changeEventSetup(
    eventId: number,
    change: (variants: VariantSetup[]) => void,
    session?: SessionMaybeUser,
) {
    const { variants } = await eventOperations.read.internalCall({ params: { id: eventId } })
    const setups = variantSetupsOf(variants)
    change(setups)
    const saved = { params: { id: eventId }, data: { variants: setups } }
    return await (session ? eventOperations.saveSetup({ ...saved, session }) : eventOperations.saveSetup.internalCall(saved))
}

/** The quota among the variants as the form holds them. */
export function quotaDraftOf(variants: VariantSetup[], quotaId: number): QuotaSetup {
    const quota = variants.flatMap(variant => variant.quotas).find(draft => draft.id === quotaId)
    if (!quota) throw new Error(`No quota ${quotaId} among the variants`)
    return quota
}

async function eventIdOfQuota(quotaId: number) {
    const quota = await prisma.eventQuota.findUniqueOrThrow({
        where: { id: quotaId },
        select: { variant: { select: { eventId: true } } },
    })
    return quota.variant.eventId
}

/**
 * A group of its own to administrate a test's events, as the requirements that say so. An event
 * needs administrators to be published, and a group no one is in gives no one access by it.
 */
export async function createAdministrators(shortName: string): Promise<VisibilityRequirement[]> {
    return await groupOf(shortName, [])
}

/** A group whose active members are the users given, and the requirement of being one. */
export async function groupOf(shortName: string, members: number[]): Promise<VisibilityRequirement[]> {
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    const group = await prisma.group.create({
        data: { groupType: 'MANUAL_GROUP', order, manualGroup: { create: { name: shortName, shortName } } },
    })
    await prisma.membership.createMany({
        data: members.map(userId => ({ userId, groupId: group.id, admin: false, active: true, order })),
    })
    return [{ conditions: [activeMembersOf(group.id)] }]
}

/**
 * An event with one slotted variant of as many slots as its quotas have places, ten minutes each and
 * five apart from the start of the event.
 */
export async function createEventWithSlots({ name, time, period, quotas, ...registering }: {
    name: string,
    time: { eventStart: Date, eventEnd: Date },
    period: { registrationStart: Date, registrationEnd: Date },
    quotas: { places: number, visibilityRequirements: VisibilityRequirement[] }[],
    waitingList: boolean,
    bindingRegistration?: boolean,
}) {
    const { id: eventId } = await eventOperations.create.internalCall({
        params: {},
        data: { kind: 'ORDINARY', name, location: 'Lophtet', ...time, visibilityAdminRequirements: [{ conditions: [] }] },
    })
    const slotCount = quotas.reduce((sum, quota) => sum + quota.places, 0)
    await eventOperations.saveSetup.internalCall({
        params: { id: eventId },
        data: {
            ...registering,
            variants: [{
                name: 'Påmelding',
                registrationType: 'SLOTTED',
                ...period,
                takesPayment: false,
                slotsStart: time.eventStart,
                slotMinutes: 10,
                breakMinutes: 5,
                totalMinutes: 15 * slotCount - 5,
                quotas: quotas.map((quota, index) => ({ name: `Kvote ${index}`, ...quota })),
            }],
        },
    })
    const variant = await prisma.eventVariant.findFirstOrThrow({
        where: { eventId },
        include: { quotas: { orderBy: { order: 'asc' } }, slots: { orderBy: { start: 'asc' } } },
    })
    return { eventId, variant, quotas: variant.quotas, slots: variant.slots }
}

/** Gives a quota the places by saving the setup of its event. */
export async function setQuotaPlaces(quotaId: number, places: number, session?: SessionMaybeUser) {
    return await changeEventSetup(await eventIdOfQuota(quotaId), variants => {
        quotaDraftOf(variants, quotaId).places = places
    }, session)
}

/** Says who may register through a quota by saving the setup of its event. */
export async function setQuotaRequirements(quotaId: number, visibilityRequirements: VisibilityRequirement[]) {
    return await changeEventSetup(await eventIdOfQuota(quotaId), variants => {
        quotaDraftOf(variants, quotaId).visibilityRequirements = visibilityRequirements
    })
}

/** Leaves a quota out of the setup of its event, which removes it. */
export async function removeQuota(quotaId: number) {
    return await changeEventSetup(await eventIdOfQuota(quotaId), variants => {
        variants.forEach(variant => {
            variant.quotas = variant.quotas.filter(quota => quota.id !== quotaId)
        })
    })
}

/** Leaves a variant out of the setup of its event, which removes it. */
export async function removeVariant(variantId: number) {
    const { eventId } = await prisma.eventVariant.findUniqueOrThrow({ where: { id: variantId }, select: { eventId: true } })
    return await changeEventSetup(eventId, variants => {
        variants.splice(variants.findIndex(variant => variant.id === variantId), 1)
    })
}

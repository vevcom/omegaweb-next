import { activeMembersOf } from './utils'
import { groupOf } from './eventSetup'
import { insertTestUser } from './users'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { eventQuotaOrder } from '@/services/events/constants'
import { changePlaces, fixVariantPlaces } from '@/services/events/registration/fixState'
import { eventRegistrationQueueOrder } from '@/services/events/registration/queue'

const MINUTE = 60 * 1000
const eventStart = new Date('2040-01-01T12:00:00Z')
const queueStart = new Date('2026-01-01T12:00:00Z')

const members = ['member1', 'member2', 'member3', 'member4'] as const
const others = ['other1', 'other2', 'other3', 'other4'] as const

export type Registrant = typeof members[number] | typeof others[number] | 'guest1' | 'guest2'

/** Where a registration is before the change: in a quota and a slot, by their position, or waiting without a quota. */
export type SeededRegistration = {
    who: Registrant,
    quota?: number,
    slot?: number,
    paid?: boolean,
    promotedAt?: Date,
    /** The minute it queued at, which is its position in the list unless said. */
    queuedAtMinute?: number,
}

export type SeededVariant = {
    quotas: { places: number, onlyMembers?: boolean }[],
    /** How many slots the variant has, which is a list variant without them. */
    slots?: number,
    registrations: SeededRegistration[],
    /** Those with a seat on a linked event, which the event then requires. */
    linkedEventSeats?: Registrant[],
    /** Those who wait for a place in another variant of the event too. */
    waitingInOtherVariant?: Registrant[],
    allowsSeveralVariants?: boolean,
}

/** The change before the pass, by who joins and the positions of slots. */
export type SeededChange = {
    joining?: { who: Registrant, slot: number | null },
    freedSlot?: number,
}

/** An event, and one it can be linked to, whose variants are made anew by each `seed`. */
export async function createPlacesEvent(name: string) {
    const users = await Promise.all([...members, ...others].map(async who => (
        { who, id: (await insertTestUser(`${name}-${who}`)).id }
    )))
    const userIdOf = (who: Registrant) => users.find(user => user.who === who)?.id ?? null
    const [memberRequirement] = await groupOf(name, users.slice(0, members.length).map(user => user.id))
    const groupId = memberRequirement.conditions[0].groupId
    const eventId = await createEvent(name)
    const linkedEventId = await createEvent(`${name}, koblet`)

    async function seed(seeded: SeededVariant) {
        await prisma.eventRegistration.deleteMany({
            where: { OR: [eventId, linkedEventId].flatMap(id => [
                { quota: { variant: { eventId: id } } },
                { waitingListVariant: { eventId: id } },
            ]) },
        })
        await prisma.eventVariant.deleteMany({ where: { eventId: { in: [eventId, linkedEventId] } } })
        await prisma.event.update({
            where: { id: eventId },
            data: {
                allowRegistrationInMultipleVariants: seeded.allowsSeveralVariants ?? false,
                linkedEventId: seeded.linkedEventSeats ? linkedEventId : null,
                requiresLinkedEventSeat: seeded.linkedEventSeats !== undefined,
            },
        })

        const variant = await createVariant(eventId, seeded.quotas, seeded.slots)
        const otherVariant = await createVariant(eventId, [{ places: 0 }])
        const linkedVariant = await createVariant(linkedEventId, [{ places: 10 }])
        const registrationIds = new Map<Registrant, number>()
        const inOrder = seeded.registrations.map((registration, position) => ({ queuedAtMinute: position, ...registration }))
        for (const { who, quota, slot, paid, promotedAt, queuedAtMinute } of inOrder) {
            const { id } = await prisma.eventRegistration.create({
                data: {
                    ...(quota === undefined
                        ? { state: 'WAITING_LIST', waitingListVariant: { connect: { id: variant.id } } }
                        : { state: 'IN_QUOTA', quota: { connect: { id: variant.quotas[quota].id } } }),
                    ...(slot === undefined ? {} : { slot: { connect: { id: variant.slots[slot].id } } }),
                    ...registrantOf(who),
                    manuallyPaid: paid ?? false,
                    promotedAt,
                    queuedAt: new Date(queueStart.getTime() + queuedAtMinute * MINUTE),
                },
            })
            registrationIds.set(who, id)
        }
        await prisma.eventRegistration.createMany({
            data: [
                ...(seeded.waitingInOtherVariant ?? []).map(who => (
                    { state: 'WAITING_LIST' as const, waitingListVariantId: otherVariant.id, userId: userIdOf(who) }
                )),
                ...(seeded.linkedEventSeats ?? []).map(who => (
                    { state: 'IN_QUOTA' as const, quotaId: linkedVariant.quotas[0].id, userId: userIdOf(who) }
                )),
            ],
        })

        const whoHas = (registrationId: number) => (
            Array.from(registrationIds).find(([, id]) => id === registrationId)?.[0] ?? `registration ${registrationId}`
        )
        const slotNumber = (start: Date) => variant.slots.findIndex(slot => slot.start.getTime() === start.getTime())

        return {
            /** Runs the pass as a change of places does, and gives whom it tells, with the slot they got. */
            fixPlaces: async ({ joining, freedSlot }: SeededChange = {}) => {
                const joiningId = joining && registrationIds.get(joining.who)
                const { promoted } = await changePlaces(prisma, eventId, async tx => ({
                    promoted: await fixVariantPlaces(tx, variant.id, {
                        joining: joining && joiningId !== undefined
                            ? { id: joiningId, slotId: joining.slot === null ? null : variant.slots[joining.slot].id }
                            : undefined,
                        freedSlotId: freedSlot === undefined ? undefined : variant.slots[freedSlot].id,
                    }),
                }))
                return promoted.map(({ id, slot }) => (
                    slot ? `${whoHas(id)}: slot ${slotNumber(slot.start)}` : whoHas(id)
                ))
            },
            /** Where each registration is, in queue order. */
            places: async () => {
                const registrations = await prisma.eventRegistration.findMany({
                    where: { id: { in: Array.from(registrationIds.values()) } },
                    orderBy: eventRegistrationQueueOrder,
                    select: { id: true, quotaId: true, slot: true },
                })
                return registrations.map(({ id, quotaId, slot }) => [
                    `${whoHas(id)}: `,
                    quotaId === null ? 'waits' : `quota ${variant.quotas.findIndex(quota => quota.id === quotaId)}`,
                    slot ? `, slot ${slotNumber(slot.start)}` : '',
                ].join(''))
            },
            promotedAt: async (who: Registrant) => (await prisma.eventRegistration.findUniqueOrThrow({
                where: { id: registrationIds.get(who) },
                select: { promotedAt: true },
            })).promotedAt,
            waitingInOtherVariant: async () => {
                const registrations = await prisma.eventRegistration.findMany({
                    where: { waitingListVariantId: otherVariant.id },
                    orderBy: { id: 'asc' },
                    select: { userId: true },
                })
                return registrations.map(({ userId }) => users.find(user => user.id === userId)?.who)
            },
        }
    }

    function registrantOf(who: Registrant) {
        const userId = userIdOf(who)
        return userId === null
            ? { contact: { create: { name: who, email: `${who}@example.com` } } }
            : { user: { connect: { id: userId } } }
    }

    async function createVariant(ofEventId: number, quotas: SeededVariant['quotas'], slots?: number) {
        return await prisma.eventVariant.create({
            data: {
                event: { connect: { id: ofEventId } },
                order: await prisma.eventVariant.count({ where: { eventId: ofEventId } }),
                name: 'Påmelding',
                registrationType: slots === undefined ? 'LIST' : 'SLOTTED',
                registrationStart: queueStart,
                registrationEnd: eventStart,
                slots: {
                    create: Array.from({ length: slots ?? 0 }, (_, position) => ({
                        start: new Date(eventStart.getTime() + position * 10 * MINUTE),
                        end: new Date(eventStart.getTime() + (position + 1) * 10 * MINUTE),
                    })),
                },
                quotas: {
                    create: quotas.map(({ places, onlyMembers }, order) => ({
                        order,
                        name: `Kvote ${order}`,
                        places,
                        visibility: {
                            create: onlyMembers
                                ? { requirements: { create: { conditions: { create: activeMembersOf(groupId) } } } }
                                : {},
                        },
                    })),
                },
            },
            include: { quotas: { orderBy: eventQuotaOrder }, slots: { orderBy: { start: 'asc' } } },
        })
    }

    return { seed, userIdOf }
}

async function createEvent(name: string) {
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name,
            location: 'Lophtet',
            eventStart,
            eventEnd: new Date(eventStart.getTime() + 120 * MINUTE),
            visibilityAdminRequirements: [{ conditions: [] }],
        },
    })
    return id
}

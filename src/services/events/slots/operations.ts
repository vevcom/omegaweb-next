import '@ow-server-only'
import { eventSlotContract, eventSlotInternalContract } from './contract'
import { slotsInWords } from './display'
import { sameSlots, slotsOfSchedule } from './schedule'
import { slotHolderForCompanySelection, slotScheduleSelection } from './constants'
import { readEventAccessOfVariant } from '@/services/events/access'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { placesOf } from '@/services/events/quotas/placesOf'
import { registrantName } from '@/services/events/registration/registrantName'
import { registrationsOfVariant } from '@/services/events/registration/queue'
import { eventRegistrationQueueOrder } from '@/services/events/registration/constants'
import { changedFields } from '@/lib/changedFields'
import { validTransactionFilter } from '@/services/ledger/transactions/constants'
import { ServiceError } from '@/services/error'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import type {
    CompanySchedule,
    Slot,
    SlotBoard,
    SlotChange,
    SlotHolderForCompany,
    SlotOfVariant,
    SlotPlacing,
} from './types'
import type { Prisma } from '@/prisma-generated-pn-types'

/** A registration that is paid for, by hand or through the ledger. */
const hasPaid = {
    OR: [{ manuallyPaid: true }, { ledgerTransactions: { some: validTransactionFilter } }],
} as const satisfies Prisma.EventRegistrationWhereInput

/**
 * Makes the schedule of a variant the one given, and holds its places to its slots: the quotas of
 * a slotted variant have as many places together as it has slots. A slotted variant has a schedule
 * and a list variant none.
 *
 * The slots are made again only when the schedule changes, so a schedule saved as it is keeps its
 * rows whatever `slotsOfSchedule` would make of it now. One that gives the same slots keeps their
 * rows too. One that gives other slots replaces them, and while anyone holds a slot it takes a
 * placing: each who holds one is put in a new slot or on the waiting list, keeping their place in
 * the queue, or everyone registered to the variant is removed. Returns what that did to each.
 *
 * Run it once the type and the quotas of the variant are saved, by whoever holds `lockEvent`, as
 * `eventVariantOperations.internal.saveSetup` does, and fix the places after it: the placing must
 * still stand once they are, see `eventOperations.saveSetup`.
 */
const saveSchedule = defineSubOperation(eventSlotInternalContract.saveSchedule, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params: { variantId }, data: { schedule, placing } }): Promise<SlotChange[]> => {
        const variant = await prisma.eventVariant.findUniqueOrThrow({
            where: { id: variantId },
            select: {
                registrationType: true,
                slotSchedule: { select: slotScheduleSelection },
                quotas: { select: { places: true } },
            },
        })
        if (variant.registrationType === 'SLOTTED' && !schedule) {
            throw new ServiceError('BAD PARAMETERS', 'En variant med tidsluker må ha en timeplan.')
        }
        if (variant.registrationType === 'LIST' && schedule) {
            throw new ServiceError('BAD PARAMETERS', 'Bare en variant med tidsluker har en timeplan.')
        }

        const saved = variant.slotSchedule
        const changed = schedule && saved ? Object.keys(changedFields(saved, schedule)).length > 0 : schedule !== saved
        let changes: SlotChange[] = []
        if (changed) {
            const slots = schedule ? slotsOfSchedule(schedule) : []
            const savedSlots = await prisma.eventSlot.findMany({
                where: { variantId },
                select: { start: true, end: true },
                orderBy: { start: 'asc' },
            })
            if (!sameSlots(savedSlots, slots)) changes = await replaceSlots(prisma, variantId, slots, placing)
            if (schedule) {
                await prisma.eventSlotSchedule.upsert({
                    where: { variantId },
                    create: { variantId, ...schedule },
                    update: schedule,
                })
            } else {
                await prisma.eventSlotSchedule.delete({ where: { variantId } })
            }
        }

        if (!schedule) return changes
        const places = placesOf(variant.quotas)
        const slotCount = await prisma.eventSlot.count({ where: { variantId } })
        if (places !== slotCount) {
            throw new ServiceError(
                'BAD PARAMETERS',
                `Kvotene har ${places} plasser til sammen, men det er ${slotsInWords(slotCount)}. De må være like mange.`
            )
        }
        return changes
    },
})

export const eventSlotOperations = {
    /** The slots of a variant in order, with which are free. A list variant has none. */
    readOfVariant: defineOperation(eventSlotContract.readOfVariant, {
        read: true,
        authorizerData: ({ params, prisma }) => readEventAccessOfVariant(prisma, params.variantId),
        operation: async ({ prisma, params }): Promise<SlotOfVariant[]> => {
            const slots = await prisma.eventSlot.findMany({
                where: { variantId: params.variantId },
                orderBy: { start: 'asc' },
                select: { id: true, start: true, end: true, registration: { select: { id: true } } },
            })
            return slots.map(({ registration, ...slot }) => ({ ...slot, free: registration === null }))
        },
    }),

    /** The slots of a variant in order, with who holds each, and who is registered without one. */
    readBoard: defineOperation(eventSlotContract.readBoard, {
        read: true,
        authorizerData: ({ params, prisma }) => readEventAccessOfVariant(prisma, params.variantId),
        operation: async ({ prisma, params }): Promise<SlotBoard> => {
            const slots = await prisma.eventSlot.findMany({
                where: { variantId: params.variantId },
                orderBy: { start: 'asc' },
                select: {
                    id: true,
                    start: true,
                    end: true,
                    registration: {
                        select: {
                            id: true,
                            user: { select: { firstname: true, lastname: true } },
                            contact: { select: { name: true } },
                            manuallyPaid: true,
                            ledgerTransactions: { where: validTransactionFilter, select: { id: true }, take: 1 },
                        },
                    },
                },
            })
            const withoutSlot = await prisma.eventRegistration.findMany({
                where: { ...registrationsOfVariant(params.variantId), slotId: null },
                orderBy: eventRegistrationQueueOrder,
                select: { id: true },
            })
            return {
                slots: slots.map(({ registration, ...slot }) => ({
                    ...slot,
                    holder: registration && {
                        registrationId: registration.id,
                        name: registrantName(registration),
                        paid: registration.manuallyPaid || registration.ledgerTransactions.length > 0,
                    },
                })),
                withoutSlot: withoutSlot.map(({ id }) => id),
            }
        },
    }),

    /**
     * The slots of a variant in order, with who holds each, and how many wait, for the users of the
     * event's company when its kind shows them that.
     */
    readCompanySchedule: defineOperation(eventSlotContract.readCompanySchedule, {
        read: true,
        authorizerData: async ({ params, prisma }) => (await prisma.eventVariant.findUniqueOrThrow({
            where: { id: params.variantId },
            select: { event: { select: { companyId: true, kind: true } } },
        })).event,
        operation: async ({ prisma, params }): Promise<CompanySchedule> => {
            const variant = await prisma.eventVariant.findUniqueOrThrow({
                where: { id: params.variantId },
                select: {
                    slots: {
                        orderBy: { start: 'asc' },
                        select: {
                            id: true,
                            start: true,
                            end: true,
                            registration: { select: slotHolderForCompanySelection },
                        },
                    },
                    _count: { select: { waitingListRegistrations: true } },
                },
            })
            return {
                slots: variant.slots.map(({ registration, ...slot }) => ({
                    ...slot,
                    holder: registration && holderForCompany(registration),
                })),
                waiting: variant._count.waitingListRegistrations,
            }
        },
    }),

    internal: {
        saveSchedule,
    },
} as const

/**
 * Replaces the slots of a variant with the ones given, and moves those who hold one as the placing
 * says. A held slot cannot be deleted, so every slot is let go before the old ones are deleted, and
 * those placed take theirs once the new ones are made.
 */
async function replaceSlots(
    prisma: Prisma.TransactionClient,
    variantId: number,
    slots: Slot[],
    placing: SlotPlacing,
): Promise<SlotChange[]> {
    const holders = await readHolders(prisma, variantId)
    if (!placing && holders.length > 0) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Noen har tidsluker som ikke finnes i den nye timeplanen. Plasser dem i de nye tidslukene, eller meld av alle.'
        )
    }
    if (placing?.removeEveryone) await assertRemovingWhoWasConfirmed(prisma, variantId, placing.registrationIds)
    const removed = placing?.removeEveryone
        ? await eventRegistrationOperations.internal.removeAllOfVariant.internalCall({ prisma, params: { variantId } })
        : []
    const placed = placing && !placing.removeEveryone ? placementsOf(holders, slots, placing.placements) : []
    const toWaitingList = placed.flatMap(({ holder, slot }) => (slot ? [] : [holder.id]))
    // createPayment holds this row lock, not the event's, so a payment from balance is either seen below or
    // finds them waiting.
    await prisma.$queryRaw`SELECT id FROM "EventRegistration" WHERE id = ANY(${toWaitingList}) ORDER BY id FOR UPDATE`
    // A place that is paid for is not taken back by a placing, as `fixVariantPlaces` keeps it too.
    if (await prisma.eventRegistration.count({ where: { id: { in: toWaitingList }, ...hasPaid } }) > 0) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Noen som har betalt for plassen sin, er satt på ventelisten. Gi dem en tidsluke, eller meld dem av.'
        )
    }

    await eventRegistrationOperations.internal.releaseSlots.internalCall({
        prisma,
        params: { variantId },
        data: { toWaitingList },
    })
    await prisma.eventSlot.deleteMany({ where: { variantId } })
    // Attendance was finished for the old slots, and no one has failed to come to the new ones yet.
    await prisma.eventVariant.update({ where: { id: variantId }, data: { attendanceFinishedAt: null } })
    const made = await prisma.eventSlot.createManyAndReturn({
        data: slots.map(slot => ({ variantId, ...slot })),
        select: { id: true, start: true },
    })
    await eventRegistrationOperations.internal.takeSlots.internalCall({
        prisma,
        params: { variantId },
        data: {
            placements: placed.flatMap(({ holder, slot }) => {
                const madeSlot = slot && made.find(candidate => candidate.start.getTime() === slot.start.getTime())
                return madeSlot ? [{ registrationId: holder.id, slotId: madeSlot.id }] : []
            }),
        },
    })

    return [
        ...placed.map(({ holder: { id, userId, contact, slot: before }, slot }) => (
            { registrationId: id, variantId, userId, contact, before, after: slot, removed: false }
        )),
        ...removed.map(({ id, userId, contact }) => ({
            registrationId: id,
            variantId,
            userId,
            contact,
            before: holders.find(holder => holder.id === id)?.slot ?? null,
            after: null,
            removed: true,
        })),
    ]
}

type Holder = Awaited<ReturnType<typeof readHolders>>[number]

async function readHolders(prisma: Prisma.TransactionClient, variantId: number) {
    const registrations = await prisma.eventRegistration.findMany({
        where: { slot: { variantId } },
        select: {
            id: true,
            userId: true,
            contact: { select: { email: true } },
            slot: { select: { start: true, end: true } },
        },
    })
    return registrations.flatMap(({ slot, ...holder }) => (slot ? [{ ...holder, slot }] : []))
}

/**
 * Refuses to remove everyone registered to the variant when they are others than those the form
 * knew, so that no one who came since is removed unseen. Run it under `lockEvent`.
 */
async function assertRemovingWhoWasConfirmed(prisma: Prisma.TransactionClient, variantId: number, confirmed: number[]) {
    const registrations = await prisma.eventRegistration.findMany({
        where: registrationsOfVariant(variantId),
        select: { id: true },
    })
    const known = new Set(confirmed)
    if (registrations.length !== known.size || registrations.some(({ id }) => !known.has(id))) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Påmeldingene er endret siden skjemaet ble åpnet. Last inn siden på nytt, '
            + 'endre timeplanen igjen, og se hvem som meldes av.'
        )
    }
}

/**
 * Where a placing puts each who holds a slot: the new slot that starts when it says, or the waiting
 * list. It must name everyone who holds a slot once and no slot twice. One that names others than
 * those who hold a slot was made before someone registered or left.
 */
function placementsOf(
    holders: Holder[],
    slots: Slot[],
    placements: { registrationId: number, slotStart: Date | null }[],
) {
    if (new Set(placements.map(placement => placement.registrationId)).size !== placements.length) {
        throw new ServiceError('BAD PARAMETERS', 'Noen er plassert to ganger.')
    }
    const named = placements.flatMap(({ registrationId, slotStart }) => {
        const holder = holders.find(candidate => candidate.id === registrationId)
        return holder ? [{ holder, slotStart }] : []
    })
    if (named.length !== placements.length || named.length !== holders.length) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Påmeldingene er endret siden skjemaet ble åpnet. Last inn siden på nytt, '
            + 'endre timeplanen igjen, og plasser dem.'
        )
    }
    const placed = named.map(({ holder, slotStart }) => {
        const slot = slotStart && slots.find(candidate => candidate.start.getTime() === slotStart.getTime())
        if (slot === undefined) throw new ServiceError('BAD PARAMETERS', 'Noen er plassert i en tidsluke som ikke finnes.')
        return { holder, slot }
    })
    const taken = placed.flatMap(({ slot }) => (slot ? [slot] : []))
    if (new Set(taken).size !== taken.length) {
        throw new ServiceError('BAD PARAMETERS', 'To er plassert i samme tidsluke.')
    }
    return placed
}

function holderForCompany(
    { user, contact }: Prisma.EventRegistrationGetPayload<{ select: typeof slotHolderForCompanySelection }>,
): SlotHolderForCompany {
    const groups = user?.memberships.map(membership => membership.group) ?? []
    const programmes = groups.flatMap(group => (group.studyProgramme ? [group.studyProgramme.name] : []))
    return {
        name: registrantName({ user, contact }),
        email: user ? user.email : contact?.email ?? null,
        class: groups.find(group => group.class)?.class?.level ?? null,
        // A programme a user is a member of in several orders is named once.
        studyProgrammes: Array.from(new Set(programmes)),
    }
}

import '@ow-server-only'
import { eventRegistrationNotAttendedSelection, REGISTRATION_READER_TYPE } from './constants'
import { queueSegmentOrder, registrationsOfEvent, seatedInEvent } from './queue'
import { orderByOf } from '@/lib/paging/sortedPageSelection'
import { dotOperations } from '@/services/dots/operations'
import { Smorekopp } from '@/services/error'
import { eventDotRules } from '@/services/events/dotRules'
import { hasStarted } from '@/services/events/setupChecks'
import type { eventRegistrationContract } from './contract'
import type { DotPunishment, EventRegistrationNotAttended } from './types'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { z } from 'zod'

type Contract = typeof eventRegistrationContract

const refusalsOfOne = {
    notRegistered: 'Denne brukeren er ikke påmeldt arrangementet.',
    notAbsent: 'Denne brukeren møtte opp, eller hadde ikke plass på arrangementet.',
    hasDot: 'Denne brukeren har allerede fått prikker for ikke å ha møtt opp.',
}

const refusalsOfSeveral: typeof refusalsOfOne = {
    notRegistered: 'Noen av brukerne er ikke påmeldt arrangementet.',
    notAbsent: 'Noen av brukerne møtte opp, eller hadde ikke plass på arrangementet.',
    hasDot: 'Noen av brukerne har allerede fått prikker for ikke å ha møtt opp. Last siden på nytt.',
}

/** Gives one registered to the event a dot, as `createDot` says. Run it under `lockEvent`. */
export async function giveDotAtEvent(
    tx: Prisma.TransactionClient,
    { eventId, userId, accuserId }: z.infer<Contract['createDot']['params']>,
    { eventReason, ...dot }: z.infer<Contract['createDot']['data']>,
) {
    if (!await allRegistered(tx, eventId, [userId])) {
        throw new Smorekopp('DISSALLOWED', refusalsOfOne.notRegistered)
    }
    const event = await readEventOfDots(tx, eventId)
    if (eventReason === 'NO_SHOW') await assertMayGetNoShowDots(tx, event, [userId], refusalsOfOne)
    return await dotOperations.internal.createInternal.internalCall({
        prisma: tx,
        params: { accuserId },
        data: {
            ...dot,
            userId,
            event: { id: event.id, name: event.name, reason: eventReason ?? null },
        },
    })
}

/** Gives each of the users a dot for not showing up, as `createDotsForNonattendingUsers` says. Run it under `lockEvent`. */
export async function giveNoShowDots(
    tx: Prisma.TransactionClient,
    { eventId, accuserId }: z.infer<Contract['createDotsForNonattendingUsers']['params']>,
    data: z.infer<Contract['createDotsForNonattendingUsers']['data']>,
) {
    if (!await allRegistered(tx, eventId, data.userIds)) {
        throw new Smorekopp('DISSALLOWED', refusalsOfSeveral.notRegistered)
    }
    const event = await readEventOfDots(tx, eventId)
    await assertMayGetNoShowDots(tx, event, data.userIds, refusalsOfSeveral)
    return await dotOperations.internal.createManyInternal.internalCall({
        prisma: tx,
        params: { accuserId },
        data: { ...data, event: { id: event.id, name: event.name, reason: 'NO_SHOW' } },
    })
}

/** The registrations whose user may be given a dot for not showing up, once the event has started. */
export async function readAbsentWithoutDot(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
): Promise<EventRegistrationNotAttended[]> {
    const registrations = await prisma.eventRegistration.findMany({
        where: {
            ...notAttendedFilter(eventId),
            user: { dots: { none: noShowDotsOf(eventId) } },
        },
        orderBy: orderByOf(queueSegmentOrder(REGISTRATION_READER_TYPE.REGISTRATIONS)),
        select: eventRegistrationNotAttendedSelection,
    })
    return registrations.flatMap(registration => (
        registration.user ? [{ ...registration, user: registration.user }] : []
    ))
}

/** What the active dots of a user hold them back from when they register. */
export async function dotPunishmentOf(
    prisma: PrismaPossibleTransaction<false>,
    userId: number,
): Promise<DotPunishment> {
    const dots = await dotOperations.internal.numberOfActiveDotsForUser.internalCall({ params: { userId }, prisma })
    const reached = eventDotRules.atRegistration.findLast(step => dots >= step.activeDots)
    return reached?.punishment ?? { type: 'none' }
}

type EventOfDots = Awaited<ReturnType<typeof readEventOfDots>>

/** Refuses before the event starts, then when one of the users is not absent, then when one has a dot for it already. */
async function assertMayGetNoShowDots(
    tx: Prisma.TransactionClient,
    event: EventOfDots,
    userIds: number[],
    refusals: typeof refusalsOfOne,
) {
    if (!hasStarted(event)) {
        throw new Smorekopp(
            'BAD DATA',
            'Arrangementet har ikke startet, så ingen kan få prikker for ikke å ha møtt opp ennå.'
        )
    }
    if (!await allRegistered(tx, event.id, userIds, notAttendedFilter(event.id))) {
        throw new Smorekopp('BAD DATA', refusals.notAbsent)
    }
    if (await someHaveNoShowDot(tx, event.id, userIds)) {
        throw new Smorekopp('DUPLICATE', refusals.hasDot)
    }
}

function notAttendedFilter(eventId: number): Prisma.EventRegistrationWhereInput {
    return { ...seatedInEvent(eventId), attendedAt: null }
}

/** Whether every one of the users is registered to the event, with a registration matching `where` when given. */
async function allRegistered(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    userIds: number[],
    where: Prisma.EventRegistrationWhereInput = registrationsOfEvent(eventId)
) {
    const uniqueUserIds = Array.from(new Set(userIds))
    const registered = await prisma.eventRegistration.findMany({
        where: { ...where, userId: { in: uniqueUserIds } },
        select: { userId: true },
        distinct: ['userId'],
    })
    return registered.length === uniqueUserIds.length
}

function noShowDotsOf(eventId: number) {
    return { eventId, eventReason: 'NO_SHOW' } satisfies Prisma.DotWhereInput
}

async function someHaveNoShowDot(prisma: PrismaPossibleTransaction<false>, eventId: number, userIds: number[]) {
    return await prisma.dot.count({ where: { ...noShowDotsOf(eventId), userId: { in: userIds } } }) > 0
}

async function readEventOfDots(prisma: PrismaPossibleTransaction<false>, eventId: number) {
    return await prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { id: true, name: true, eventStart: true, eventEnd: true },
    })
}

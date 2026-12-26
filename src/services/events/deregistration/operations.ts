import '@ow-server-only'
import { suggestedDotsOf } from './suggestedDots'
import { answeredDeregistrationSelection, openDeregistrationSelection } from './constants'
import { eventDeregistrationContract } from './contract'
import { deregistrationAnswerMail } from './deregistrationAnswerMail'
import { registrationQueueTransaction } from '@/services/events/registration/constants'
import { fixVariantPlaces, notifyPromoted } from '@/services/events/registration/fixState'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { lockEvent } from '@/services/events/registration/queue'
import { registrantName } from '@/services/events/registration/registrantName'
import { readEventAccess } from '@/services/events/access'
import { dotOperations } from '@/services/dots/operations'
import { displayDots } from '@/services/dots/display'
import { Smorekopp } from '@/services/error'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { AnswerMessage, OpenDeregistration } from './types'
import type { Prisma } from '@/prisma-generated-pn-types'

export const eventDeregistrationOperations = {
    /**
     * Asks the administrators of the event to be let off a binding registration. The registration keeps
     * its place, its slot and its payment until they have answered. One asked again after a denial is
     * the same request opened anew.
     */
    request: defineOperation(eventDeregistrationContract.request, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            registrantId: (await prisma.eventRegistration.findUniqueOrThrow({
                where: { id: params.registrationId },
                select: { userId: true },
            })).userId,
        }),
        transaction: 'OPENS',
        operation: async ({ prisma, params: { registrationId, toldDots }, data }) => {
            const { eventId } = await seatOf(prisma, registrationId)

            await prisma.$transaction(async tx => {
                await lockEvent(tx, eventId)
                const seat = await seatOf(tx, registrationId)
                const { userId, event, attendedAt, deregistrationRequest } = seat
                if (!event.bindingRegistration) {
                    throw new Smorekopp('BAD PARAMETERS', 'Du kan bare be om å bli meldt av når påmeldingen er bindende.')
                }
                const requestedAt = new Date()
                if (event.eventStart <= requestedAt) {
                    throw new Smorekopp('BAD PARAMETERS', 'Arrangementet har startet. Ta kontakt med arrangørene.')
                }
                refuseAttended(attendedAt)
                if (deregistrationRequest?.state === 'OPEN') {
                    throw new Smorekopp('DUPLICATE', 'Du har allerede bedt om å bli meldt av.')
                }

                const suggestedDots = suggestedDotsOf(seat, requestedAt)
                if (suggestedDots !== toldDots) {
                    throw new Smorekopp(
                        'BAD PARAMETERS',
                        `Avmeldingen gir nå trolig ${displayDots(suggestedDots)}. Last siden på nytt før du ber om den.`
                    )
                }

                const asked = { reason: data.reason || null, requestedAt, suggestedDots }
                await tx.eventDeregistrationRequest.upsert({
                    where: { registrationId },
                    create: { eventId, userId, registrationId, ...asked },
                    update: { ...asked, state: 'OPEN', decidedAt: null, decidedById: null },
                })
            }, registrationQueueTransaction)
        },
    }),

    /**
     * The open requests of those with a place, the first asked first. One sent to the waiting list since
     * they asked can leave by themselves, so theirs is left out until they have a place again.
     */
    readOpenOfEvent: defineOperation(eventDeregistrationContract.readOpenOfEvent, {
        read: true,
        authorizerData: ({ params, prisma }) => readEventAccess.internalCall({ prisma, params: { id: params.eventId } }),
        operation: async ({ prisma, params }): Promise<OpenDeregistration[]> => {
            const requests = await prisma.eventDeregistrationRequest.findMany({
                where: { eventId: params.eventId, state: 'OPEN', registration: { state: 'IN_QUOTA' } },
                orderBy: [{ requestedAt: 'asc' }, { id: 'asc' }],
                select: openDeregistrationSelection,
            })
            return requests.flatMap(({ user, event, registration, ...request }) => (registration?.quota ? [{
                ...request,
                name: registrantName({ user, contact: null }),
                ...placeOf(event, registration.quota.variant),
                slot: registration.slot,
                takesPayment: registration.quota.variant.takesPayment,
                paid: registration.ledgerTransactions.length > 0,
                manuallyPaid: registration.manuallyPaid,
            }] : []))
        },
    }),

    /**
     * Removes the registration as an administrator removes one, with what was paid for it given back and
     * its place and slot given on, and gives its user the dots the administrator chose, if any. The
     * approved request stays.
     */
    approve: defineOperation(eventDeregistrationContract.approve, {
        read: false,
        authorizerData: ({ params, prisma }) => accessToAnswer(prisma, params),
        transaction: 'OPENS',
        operation: async ({ prisma, params, data: { dots, message } }) => {
            const { request, promoted } = await prisma.$transaction(async tx => {
                const open = await lockOpenRequest(tx, params.requestId)
                refuseAttended(open.attendedAt)
                // Let go of first, since a request goes with its registration.
                await tx.eventDeregistrationRequest.update({
                    where: { id: params.requestId },
                    data: {
                        state: 'APPROVED',
                        registrationId: null,
                        decidedAt: new Date(),
                        decidedById: params.decidedById,
                    },
                })
                const { slotId } = await eventRegistrationOperations.internal.remove.internalCall({
                    prisma: tx,
                    params: { registrationId: open.registrationId },
                })
                const seated = await fixVariantPlaces(tx, open.variantId, { freedSlotId: slotId })
                if (dots > 0) {
                    await dotOperations.internal.createInternal.internalCall({
                        prisma: tx,
                        params: { accuserId: params.decidedById },
                        data: {
                            value: dots,
                            userId: open.userId,
                            reason: '',
                            event: { id: open.eventId, name: open.eventName, reason: 'LATE_DEREGISTRATION' },
                        },
                    })
                }
                return { request: open, promoted: seated }
            }, registrationQueueTransaction)

            await notifyPromoted(prisma, request.eventId, promoted)
            if (message !== null) {
                await deregistrationAnswerMail.sendOrLog.internalCall({
                    data: { request, answer: { state: 'APPROVED', dots }, message },
                })
            }
        },
    }),

    /** The registration stays as it is, and its user may ask again. */
    denyWithMessage: defineOperation(eventDeregistrationContract.denyWithMessage, {
        read: false,
        authorizerData: ({ params, prisma }) => accessToAnswer(prisma, params),
        transaction: 'OPENS',
        operation: ({ prisma, params, data }) => denyRequest(prisma, params, data.message),
    }),

    deny: defineOperation(eventDeregistrationContract.deny, {
        read: false,
        authorizerData: ({ params, prisma }) => accessToAnswer(prisma, params),
        transaction: 'OPENS',
        operation: ({ prisma, params }) => denyRequest(prisma, params, undefined),
    }),
} as const

type Decision = { requestId: number, decidedById: number }

/** The registration of a user with a place, and its event. Refused for one who waits, who can leave by themselves. */
async function seatOf(prisma: PrismaPossibleTransaction<false>, registrationId: number) {
    const { userId, quota, ...seat } = await prisma.eventRegistration.findUniqueOrThrow({
        where: { id: registrationId },
        select: {
            userId: true,
            attendedAt: true,
            promotedAt: true,
            quota: {
                select: {
                    variant: {
                        select: {
                            registrationEnd: true,
                            event: { select: { id: true, kind: true, bindingRegistration: true, eventStart: true } },
                        },
                    },
                },
            },
            deregistrationRequest: { select: { state: true } },
        },
    })
    if (userId === null || !quota) {
        throw new Smorekopp('BAD PARAMETERS', 'Du har ingen plass å bli meldt av fra.')
    }
    const { event, registrationEnd } = quota.variant
    return { ...seat, userId, eventId: event.id, event, registrationEnd }
}

function refuseAttended(attendedAt: Date | null) {
    if (attendedAt) {
        throw new Smorekopp('BAD PARAMETERS', 'Påmeldingen er markert som møtt, så den kan ikke meldes av.')
    }
}

async function accessToAnswer(prisma: PrismaPossibleTransaction<false>, params: Decision) {
    const { eventId } = await prisma.eventDeregistrationRequest.findUniqueOrThrow({
        where: { id: params.requestId },
        select: { eventId: true },
    })
    return { ...await readEventAccess.internalCall({ prisma, params: { id: eventId } }), userId: params.decidedById }
}

async function denyRequest(prisma: PrismaPossibleTransaction<true>, params: Decision, message: AnswerMessage) {
    const request = await prisma.$transaction(async tx => {
        const open = await lockOpenRequest(tx, params.requestId)
        await tx.eventDeregistrationRequest.update({
            where: { id: params.requestId },
            data: { state: 'DENIED', decidedAt: new Date(), decidedById: params.decidedById },
        })
        return open
    }, registrationQueueTransaction)

    if (message !== null) {
        await deregistrationAnswerMail.sendOrLog.internalCall({
            data: { request, answer: { state: 'DENIED' }, message },
        })
    }
}

function placeOf(event: { name: string, _count: { variants: number } }, variant: { name: string }) {
    return { eventName: event.name, variantName: event._count.variants > 1 ? variant.name : null }
}

/**
 * Locks the event of the request, then its user and the registration it is for, and gives the request as
 * it then stands. Refused once it is answered, so of two who answer at once the second is told here, and while
 * its registration waits, which its user can then leave by themselves.
 */
async function lockOpenRequest(tx: Prisma.TransactionClient, requestId: number) {
    const { eventId } = await tx.eventDeregistrationRequest.findUniqueOrThrow({
        where: { id: requestId },
        select: { eventId: true },
    })
    await lockEvent(tx, eventId)
    // Deleting a user locks them and then their registrations. A dot locks its user, so without this an approval
    // would lock the two the other way round.
    await tx.$queryRaw`
        SELECT u."id" FROM "User" u
        JOIN "EventDeregistrationRequest" d ON d."userId" = u."id"
        WHERE d."id" = ${requestId}
        FOR KEY SHARE OF u
    `
    // Attendance is taken and a payment is made without the event's lock, so what is read of them is read under this.
    await tx.$queryRaw`
        SELECT r."id" FROM "EventRegistration" r
        JOIN "EventDeregistrationRequest" d ON d."registrationId" = r."id"
        WHERE d."id" = ${requestId}
        FOR UPDATE OF r
    `
    const { registration, state, user, event } = await tx.eventDeregistrationRequest.findUniqueOrThrow({
        where: { id: requestId },
        select: answeredDeregistrationSelection,
    })
    if (state !== 'OPEN' || !registration) {
        throw new Smorekopp('BAD PARAMETERS', 'Ønsket er allerede behandlet.')
    }
    if (!registration.quota) {
        throw new Smorekopp('BAD PARAMETERS', 'Påmeldingen står på ventelisten nå, så brukeren kan melde seg av selv.')
    }
    const { variant } = registration.quota
    return {
        id: requestId,
        eventId,
        registrationId: registration.id,
        variantId: variant.id,
        attendedAt: registration.attendedAt,
        userId: user.id,
        email: user.email,
        ...placeOf(event, variant),
        paid: registration.ledgerTransactions.length > 0,
        manuallyPaid: registration.manuallyPaid,
    }
}

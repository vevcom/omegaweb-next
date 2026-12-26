import '@ow-server-only'
import {
    eventRegistrationAttendanceSelection,
    eventRegistrationNotAttendedSelection,
    eventRegistrationSelectionDetailed,
    eventRegistrationSelection,
    REGISTRATION_READER_TYPE,
    registrationQueueTransaction,
    upcomingRegistrationOfUserSelection,
} from './constants'
import { eventRegistrationContract, eventRegistrationInternalContract } from './contract'
import { fixVariantPlaces, leaveOtherWaitingLists, notifyPromoted } from './fixState'
import { withPaymentDeadline } from './paymentDeadline'
import { notifySlotChanges } from './notifySlotChanges'
import {
    assertHoldsRequiredSeat,
    lockRequiredLinkedEvent,
    requiredLinkedEventSelection,
    seatRefusalOf,
    seenLinkedEventIdOf,
} from './linkedEventSeat'
import {
    eventRegistrationQueueOrder,
    lockEvent,
    queuedAhead,
    queuedBehind,
    queueSegmentOrder,
    queueSegmentPage,
    registrationsOfEvent,
    registrationsOfVariant,
    seatedInEvent,
    untieQueue,
    waitingInEvent,
    waitingInVariant,
} from './queue'
import { suggestedDotsOf } from '@/services/events/deregistration/suggestedDots'
import { eventSeatingOperations } from '@/services/events/seating/operations'
import { dotOperations } from '@/services/dots/operations'
import { displayDate } from '@/lib/dates/displayDate'
import { currentEvents } from '@/services/events/archive'
import { Smorekopp } from '@/services/error'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { eventNotificationOperations } from '@/services/events/notifications/operations'
import { readEventAccess, readEventAccessOfVariant } from '@/services/events/access'
import { eventQuotaOrder, eventVariantOrder } from '@/services/events/constants'
import { eventDotRules } from '@/services/events/dotRules'
import { hasStarted } from '@/services/events/setupChecks'
import { toMatrix, visibilityIncluder } from '@/services/visibility/implement'
import { defineOperation, defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { orderByOf } from '@/lib/paging/sortedPageSelection'
import { paymentOperations } from '@/services/ledger/payments/operations'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import { refundOperations } from '@/services/ledger/refunds/operations'
import { validTransactionFilter } from '@/services/ledger/transactions/constants'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import type { EventRegistrationState, Prisma } from '@/prisma-generated-pn-types'
import type { ExpandedPayment } from '@/services/ledger/payments/types'
import type { ExpandedLedgerTransaction } from '@/services/ledger/transactions/types'
import type {
    DotPunishment,
    EventAttendanceCounts,
    EventAttendanceRegistration,
    EventAttendanceScan,
    EventRegistrationExpanded,
    EventRegistrationNotAttended,
    EventRegistrationOfUser,
    SlotAttendance,
    UpcomingRegistrationOfUser,
} from './types'

const slotTimes = { select: { start: true, end: true } } as const

const readDotPunishmentOfUser = defineOperation(eventRegistrationContract.readDotPunishmentOfUser, {
    read: true,
    authorizerData: ({ params }) => ({ userId: params.userId }),
    operation: async ({ prisma, params }): Promise<DotPunishment> => {
        const dots = await dotOperations.internal.numberOfActiveDotsForUser.internalCall({
            params,
            prisma,
        })

        const reached = eventDotRules.atRegistration.findLast(step => dots >= step.activeDots)
        return reached?.punishment ?? { type: 'none' }
    }
})

/**
 * Registers a user to a variant of an event. A user registers themselves within the registration
 * period, held back by their dots, and with the seat and the phone number the event may require. An
 * administrator registers anyone, at any time, into the quota they name. Either way the registration
 * joins the waiting list and `fixVariantPlaces` seats it if a place is free, so no one passes those
 * already waiting. On a slotted variant the registration names the free slot it is to hold, or none
 * to wait for one, see `joinVariant`.
 */
const register = defineSubOperation(eventRegistrationInternalContract.register, {
    read: false,
    transaction: 'OPENS',
    operation: async ({ prisma, params: { asAdmin, ...params } }) => {
        // The dots do not depend on the event, so they are read before its lock is taken.
        const delayMs = asAdmin ? 0 : await delayOf(prisma, params.userId)
        const { registration, promoted } = await prisma.$transaction(async tx => {
            await lockEvent(tx, params.eventId)
            const variant = await resolveVariant(tx, params.eventId, params.variantId)
            await assertMayJoin(tx, variant, params.userId)
            if (!asAdmin) {
                assertOpenForUser(variant, delayMs)
                await assertHoldsRequiredSeat(tx, variant.event, params)
                await assertHasRequiredPhoneNumber(tx, variant.event, params.userId)
            }
            const slotId = await pickedSlot(tx, variant, params.slotId)
            const placed = asAdmin
                ? await placeAsAdmin(tx, variant, { userId: params.userId }, params.quotaId ?? null, slotId)
                : await joinVariant(tx, variant, { userId: params.userId }, slotId)
            await eventNotificationOperations.internal.subscribeToInfoChannel.internalCall({
                prisma: tx,
                params: { eventId: params.eventId, userId: params.userId },
            })
            return placed
        }, registrationQueueTransaction)

        await notifyPromoted(prisma, params.eventId, promoted)
        return registration
    },
})

/**
 * Deletes a registration, and gives back what was paid for it or stops a payment on its way. Its
 * seat goes to another registration of the user, if any. Whoever calls it holds `lockEvent`, and
 * fixes the places after it.
 */
const remove = defineSubOperation(eventRegistrationInternalContract.remove, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params }) => {
        // createPayment holds this row lock, not the event's, so a payment started for the
        // registration is either seen below or finds the registration gone.
        await prisma.$queryRaw`SELECT id FROM "EventRegistration" WHERE id = ${params.registrationId} FOR UPDATE`
        const registration = await prisma.eventRegistration.findUniqueOrThrow({
            where: { id: params.registrationId },
            select: { id: true, userId: true, slotId: true, contact: { select: { email: true } } },
        })

        // A still-processing attempt (e.g. Stripe checkout open in another tab) needs
        // handling too, not just an already-SUCCEEDED one.
        const liveTransaction = await prisma.ledgerTransaction.findFirst({
            where: {
                eventRegistrationId: params.registrationId,
                OR: [{ state: 'PENDING' }, validTransactionFilter],
            },
            select: { id: true, state: true },
        })
        if (liveTransaction && registration.userId) {
            const { eventId } = await registrationContext(prisma, params.registrationId)
            await lockRequiredLinkedEvent(prisma, eventId)
            const payerAccount = await ledgerAccountOperations.read.internalCall({
                params: { userId: registration.userId },
                prisma,
            })

            if (liveTransaction.state === 'SUCCEEDED') {
                await refundOperations.reverseTransaction.internalCall({
                    params: {
                        originalTransactionId: liveTransaction.id,
                        reason: 'Avregistrert fra betalt arrangement.',
                        refundTo: payerAccount.id,
                    },
                    prisma,
                })
            } else {
                // Canceled so a late webhook can't complete it. If the payment succeeds at that
                // very moment, the cancel fails, and unregistering again reverses it instead.
                await ledgerTransactionOperations.cancel.internalCall({
                    params: { id: liveTransaction.id },
                    prisma,
                })
            }
        }

        await eventSeatingOperations.internal.handOver.internalCall({ prisma, params })
        await prisma.eventRegistration.delete({ where: { id: params.registrationId } })
        return registration
    },
})

/**
 * Unregisters, and lets `fixVariantPlaces` give the freed place on, with the slot it held. A user
 * gives a place up within the registration period of the variant, and never one of a binding event,
 * and leaves the waiting list at any time; an administrator removes any registration at any time.
 */
const unregister = defineSubOperation(eventRegistrationInternalContract.unregister, {
    read: false,
    transaction: 'OPENS',
    operation: async ({ prisma, params: { asAdmin, ...params } }) => {
        const { eventId, variantId } = await registrationContext(prisma, params.registrationId)

        const promoted = await prisma.$transaction(async tx => {
            await lockEvent(tx, eventId)
            const registration = await tx.eventRegistration.findUniqueOrThrow({
                where: { id: params.registrationId },
                select: { state: true },
            })
            const [event, variant] = await Promise.all([
                tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { bindingRegistration: true } }),
                tx.eventVariant.findUniqueOrThrow({ where: { id: variantId }, select: { registrationEnd: true } }),
            ])

            if (!asAdmin && registration.state === 'IN_QUOTA') {
                if (event.bindingRegistration) {
                    throw new Smorekopp(
                        'BAD PARAMETERS',
                        'Påmeldingen er bindende. Ta kontakt med arrangørene om du ikke kan komme.'
                    )
                }
                if (variant.registrationEnd < new Date()) {
                    throw new Smorekopp(
                        'BAD PARAMETERS',
                        'Du kan ikke melde deg av etter påmeldingsfristen. Ta kontakt med arrangørene.'
                    )
                }
            }

            const { slotId } = await remove.internalCall({
                prisma: tx,
                params: { registrationId: params.registrationId },
            })
            return await fixVariantPlaces(tx, variantId, { freedSlotId: slotId })
        }, registrationQueueTransaction)

        await notifyPromoted(prisma, eventId, promoted)
    },
})

/**
 * Gives the slot a registration holds up for another free one of its variant. A user switches
 * their own while registration to the variant is open, and an administrator anyone's at any time,
 * a guest's too, and tells them of it. The registration keeps its place, its payment and its
 * attendance.
 */
const moveToSlot = defineSubOperation(eventRegistrationInternalContract.moveToSlot, {
    read: false,
    transaction: 'OPENS',
    operation: async ({ prisma, params: { asAdmin, registrationId }, data }) => {
        const { eventId, variantId } = await registrationContext(prisma, registrationId)

        const moved = await prisma.$transaction(async tx => {
            await lockEvent(tx, eventId)
            const registration = await tx.eventRegistration.findUniqueOrThrow({
                where: { id: registrationId },
                select: { slotId: true, userId: true, contact: { select: { email: true } }, slot: slotTimes },
            })
            if (!registration.slot) {
                throw new Smorekopp('BAD PARAMETERS', 'Påmeldingen har ingen tidsluke å bytte.')
            }
            if (!asAdmin) {
                const variant = await tx.eventVariant.findUniqueOrThrow({
                    where: { id: variantId },
                    select: { registrationStart: true, registrationEnd: true },
                })
                const now = new Date()
                if (now < variant.registrationStart || variant.registrationEnd < now) {
                    throw new Smorekopp('BAD PARAMETERS', 'Tidsluken kan bare byttes mens påmeldingen er åpen.')
                }
            }
            if (data.slotId === registration.slotId) return null

            await assertSlotFree(tx, variantId, data.slotId)
            const { slot } = await tx.eventRegistration.update({
                where: { id: registrationId },
                data: { slotId: data.slotId },
                select: { slot: slotTimes },
            })
            return {
                registrationId,
                variantId,
                userId: registration.userId,
                contact: registration.contact,
                before: registration.slot,
                after: slot,
                removed: false,
            }
        }, registrationQueueTransaction)

        if (moved && asAdmin) await notifySlotChanges(prisma, eventId, [moved])
    },
})

/*
 * The writes of the registrations when the slots of a variant are made again, for
 * `eventSlotOperations.internal.saveSchedule`. Whoever saves the schedule holds `lockEvent` and
 * fixes the places after it.
 */

/** Removes everyone registered to the variant, those waiting too, as an administrator removes one. */
const removeAllOfVariant = defineSubOperation(eventRegistrationInternalContract.removeAllOfVariant, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params }) => {
        // All the event's are locked before the first is paid back. A refund holds the event's account
        // until the save is done, and a payment waits for that account while it holds its registration.
        await prisma.$queryRaw`
            SELECT r."id" FROM "EventRegistration" r
            LEFT JOIN "EventQuota" q ON q."id" = r."quotaId"
            JOIN "EventVariant" v ON v."id" = COALESCE(q."variantId", r."waitingListVariantId")
            WHERE v."eventId" = (SELECT "eventId" FROM "EventVariant" WHERE "id" = ${params.variantId})
            ORDER BY r."id"
            FOR UPDATE OF r
        `
        const registrations = await prisma.eventRegistration.findMany({
            where: registrationsOfVariant(params.variantId),
            orderBy: { id: 'asc' },
            select: { id: true },
        })
        const removed = []
        for (const { id } of registrations) {
            removed.push(await remove.internalCall({ prisma, params: { registrationId: id } }))
        }
        return removed
    },
})

/** Takes every slot of the variant from whoever holds it, and sends those named to its waiting list. */
const releaseSlots = defineSubOperation(eventRegistrationInternalContract.releaseSlots, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data }) => {
        for (const registrationId of data.toWaitingList) {
            await eventSeatingOperations.internal.handOver.internalCall({ prisma, params: { registrationId } })
        }
        await prisma.eventRegistration.updateMany({
            where: { id: { in: data.toWaitingList }, quota: { variantId: params.variantId } },
            data: {
                state: 'WAITING_LIST',
                quotaId: null,
                waitingListVariantId: params.variantId,
                promotedAt: null,
                slotId: null,
            },
        })
        await prisma.eventRegistration.updateMany({
            where: { slot: { variantId: params.variantId } },
            data: { slotId: null },
        })
    },
})

/** Gives each registration named, which has a place in the variant, the slot of it named with it. */
const takeSlots = defineSubOperation(eventRegistrationInternalContract.takeSlots, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data }) => {
        for (const { registrationId, slotId } of data.placements) {
            const { count } = await prisma.eventRegistration.updateMany({
                where: { id: registrationId, quota: { variantId: params.variantId } },
                data: { slotId },
            })
            if (count === 0) throw new Smorekopp('BAD PARAMETERS', 'Påmeldingen har ikke plass i varianten.')
        }
    },
})

export const eventRegistrationOperations = {
    create: defineOperation(eventRegistrationContract.create, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            userId: params.userId,
            ...await readEventAccess.internalCall({ prisma, params: { id: params.eventId } }),
            variantQuotaVisibilities: await readVariantQuotaVisibilities(prisma, params.eventId, params.variantId),
        }),
        transaction: 'OPENS',
        operation: async ({ prisma, params }, prismaWhereFilter) => await register.internalCall({
            prisma,
            params: {
                ...params,
                asAdmin: false,
                seenLinkedEventId: await seenLinkedEventIdOf(prisma, params.eventId, prismaWhereFilter),
            },
        }),
    }),

    createAsAdmin: defineOperation(eventRegistrationContract.createAsAdmin, {
        read: false,
        authorizerData: async ({ params, prisma }) => readEventAccess.internalCall({
            prisma,
            params: { id: params.eventId },
        }),
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => await register.internalCall({
            prisma,
            params: { eventId: params.eventId, ...data, asAdmin: true },
        }),
    }),

    createGuest: defineOperation(eventRegistrationContract.createGuest, {
        read: false,
        authorizerData: async ({ params, prisma }) => readEventAccess.internalCall({
            prisma,
            params: { id: params.eventId },
        }),
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => {
            const { registration, promoted } = await prisma.$transaction(async tx => {
                await lockEvent(tx, params.eventId)
                const variant = await resolveVariant(tx, params.eventId, data.variantId)
                const slotId = await pickedSlot(tx, variant, data.slotId)
                const contact = await tx.contactDetails.create({ data: { name: data.name } })
                return await placeAsAdmin(
                    tx,
                    variant,
                    { contactId: contact.id, note: data.note },
                    data.quotaId ?? null,
                    slotId,
                )
            }, registrationQueueTransaction)

            await notifyPromoted(prisma, params.eventId, promoted)
            return registration
        },
    }),

    readDotPunishmentOfUser,

    /**
     * Why the user may not register for the event for want of the seat it requires on a
     * linked event, in the words registering would be refused with, or null.
     */
    readSeatRefusal: defineOperation(eventRegistrationContract.readSeatRefusal, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            ...await readEventAccess.internalCall({ prisma, params: { id: params.eventId } }),
            userId: params.userId,
        }),
        operation: async ({ prisma, params }, prismaWhereFilter) => await seatRefusalOf(prisma, params.eventId, {
            userId: params.userId,
            seenLinkedEventId: await seenLinkedEventIdOf(prisma, params.eventId, prismaWhereFilter),
        }),
    }),

    /** The registration of a user in a variant of an event, or null. */
    readOfUser: defineOperation(eventRegistrationContract.readOfUser, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            registrantId: params.userId,
            ...await readEventAccess.internalCall({ prisma, params: { id: params.eventId } }),
        }),
        operation: async ({ prisma, params }): Promise<EventRegistrationOfUser | null> => {
            const variant = await resolveVariant(prisma, params.eventId, params.variantId)
            const registration = await prisma.eventRegistration.findFirst({
                where: { userId: params.userId, ...registrationsOfVariant(variant.id) },
                include: {
                    quota: { select: { id: true, name: true, variantId: true } },
                    // Only need to know whether a payment exists and is still in effect, to gate
                    // the "pay for registration" UI once it's already been paid for.
                    ledgerTransactions: {
                        where: validTransactionFilter,
                        select: { id: true },
                    },
                    deregistrationRequest: { select: { state: true, requestedAt: true } },
                },
            })
            return registration && {
                ...withPaymentDeadline(registration, variant),
                variantId: variant.id,
                deregistrationDots: suggestedDotsOf({ ...variant, promotedAt: registration.promotedAt }, new Date()),
            }
        },
    }),

    /**
     * The registrations of a user for events of the given kinds that have not ended, soonest first.
     */
    readUpcomingOfUser: defineOperation(eventRegistrationContract.readUpcomingOfUser, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }): Promise<UpcomingRegistrationOfUser[]> => {
            const event: Prisma.EventWhereInput = { ...currentEvents(), kind: { in: params.kinds } }
            const registrations = await prisma.eventRegistration.findMany({
                where: {
                    userId: params.userId,
                    OR: [{ quota: { variant: { event } } }, { waitingListVariant: { event } }],
                },
                select: upcomingRegistrationOfUserSelection,
            })
            return registrations.map(registration => {
                const variant = registration.quota?.variant ?? registration.waitingListVariant
                if (!variant) {
                    throw new Smorekopp('SERVER ERROR', 'Påmeldingen hører verken til en kvote eller en venteliste.')
                }
                return {
                    id: registration.id,
                    onWaitingList: registration.state === 'WAITING_LIST',
                    variant: { id: variant.id, name: variant.name },
                    event: variant.event,
                }
            }).sort((left, right) => left.event.eventStart.getTime() - right.event.eventStart.getTime())
        },
    }),

    readPage: defineOperation(eventRegistrationContract.readPage, {
        read: true,
        authorizerData: async ({ params, prisma }) => readEventAccess.internalCall({
            prisma,
            params: { id: params.paging.details.eventId },
        }),
        operation: async ({ prisma, params }): Promise<EventRegistrationExpanded[]> => {
            const defaultImage = await standardImageCollectionOperations.readStandardImage.internalCall({
                params: { standardImage: 'DEFAULT_PROFILE_IMAGE' },
            })

            const registrations = await prisma.eventRegistration.findMany({
                ...queueSegmentPage(params.paging),
                select: eventRegistrationSelection,
            })

            return registrations.map(registration => ({
                ...registration,
                image: registration.user?.image ?? defaultImage,
            }))
        },
    }),

    readPageDetailed: defineOperation(eventRegistrationContract.readPageDetailed, {
        read: true,
        authorizerData: async ({ params, prisma }) => readEventAccess.internalCall({
            prisma,
            params: { id: params.paging.details.eventId },
        }),
        operation: async ({ prisma, params }) => await prisma.eventRegistration.findMany({
            ...queueSegmentPage(params.paging),
            select: eventRegistrationSelectionDetailed,
        }),
    }),

    updateNotes: defineOperation(eventRegistrationContract.updateNotes, {
        read: false,
        authorizerData: async ({ params, prisma }) => {
            const { userId, access } = await registrationOwnerAndAccess(prisma, params.registrationId)
            return { registrantId: userId, ...access }
        },
        operation: async ({ prisma, params, data }) => {
            const { variantId } = await registrationContext(prisma, params.registrationId)
            const variant = await prisma.eventVariant.findUniqueOrThrow({
                where: { id: variantId },
                select: { registrationEnd: true },
            })
            if (variant.registrationEnd < new Date()) {
                throw new Smorekopp('BAD PARAMETERS', 'Kan ikke endre påmelding etter påmeldingsfristen.')
            }

            return await prisma.eventRegistration.update({
                where: { id: params.registrationId },
                data: { note: data.note },
            })
        }
    }),

    destroy: defineOperation(eventRegistrationContract.destroy, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            registrantId: (await prisma.eventRegistration.findUniqueOrThrow({
                where: { id: params.registrationId },
                select: { userId: true },
            })).userId,
        }),
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => await unregister.internalCall({
            prisma,
            params: { ...params, asAdmin: false },
        }),
    }),

    destroyAsAdmin: defineOperation(eventRegistrationContract.destroyAsAdmin, {
        read: false,
        authorizerData: async ({ params, prisma }) => (
            await registrationOwnerAndAccess(prisma, params.registrationId)
        ).access,
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => await unregister.internalCall({
            prisma,
            params: { ...params, asAdmin: true },
        }),
    }),

    /** Moves a registration one step up or down the waiting list of its variant by trading queue times. */
    move: defineOperation(eventRegistrationContract.move, {
        read: false,
        authorizerData: async ({ params, prisma }) => (
            await registrationOwnerAndAccess(prisma, params.registrationId)
        ).access,
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => {
            const { eventId, variantId } = await registrationContext(prisma, params.registrationId)

            await prisma.$transaction(async tx => {
                await lockEvent(tx, eventId)
                const registration = await tx.eventRegistration.findUniqueOrThrow({
                    where: { id: params.registrationId },
                    select: { id: true, queuedAt: true, state: true },
                })
                if (registration.state !== 'WAITING_LIST') {
                    throw new Smorekopp('BAD PARAMETERS', 'Bare ventelisten har en kø å flytte i.')
                }
                const up = params.direction === 'UP'

                const neighbour = await tx.eventRegistration.findFirst({
                    where: {
                        ...waitingInVariant(variantId),
                        ...(up ? queuedAhead(registration) : queuedBehind(registration)),
                    },
                    orderBy: up
                        ? [{ queuedAt: 'desc' }, { id: 'desc' }]
                        : eventRegistrationQueueOrder,
                    select: { id: true, queuedAt: true },
                })
                if (!neighbour) {
                    throw new Smorekopp(
                        'BAD PARAMETERS',
                        up ? 'Påmeldingen er allerede først i køen.' : 'Påmeldingen er allerede sist i køen.'
                    )
                }

                const ahead = up ? neighbour : registration
                const behind = up ? registration : neighbour
                // On equal times the id decides, so trading them would change nothing.
                const times = ahead.queuedAt.getTime() === behind.queuedAt.getTime()
                    ? await untieQueue(tx, variantId)
                    : new Map([[ahead.id, ahead.queuedAt], [behind.id, behind.queuedAt]])
                await tx.eventRegistration.update({ where: { id: behind.id }, data: { queuedAt: times.get(ahead.id) } })
                await tx.eventRegistration.update({ where: { id: ahead.id }, data: { queuedAt: times.get(behind.id) } })
            }, registrationQueueTransaction)
        },
    }),

    /**
     * Gives a registration a place in a quota of its variant, from the waiting list or from another
     * quota, and lets `fixVariantPlaces` fill what it left. The administrator is held to the
     * quota's places, not its visibility.
     */
    moveToQuota: defineOperation(eventRegistrationContract.moveToQuota, {
        read: false,
        authorizerData: async ({ params, prisma }) => (
            await registrationOwnerAndAccess(prisma, params.registrationId)
        ).access,
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => {
            const { eventId, variantId } = await registrationContext(prisma, params.registrationId)

            const promoted = await prisma.$transaction(async tx => {
                await lockEvent(tx, eventId)
                const registration = await tx.eventRegistration.findUniqueOrThrow({
                    where: { id: params.registrationId },
                    select: { id: true, quotaId: true, userId: true, state: true, contact: { select: { email: true } } },
                })
                const quota = await tx.eventQuota.findUniqueOrThrow({
                    where: { id: data.quotaId },
                    select: {
                        variantId: true,
                        places: true,
                        _count: { select: { registrations: true } },
                        variant: {
                            select: {
                                id: true,
                                eventId: true,
                                registrationType: true,
                                event: { select: { allowRegistrationInMultipleVariants: true } },
                            },
                        },
                    },
                })
                if (quota.variantId !== variantId) {
                    throw new Smorekopp('BAD PARAMETERS', 'Kvoten hører ikke til varianten.')
                }
                if (registration.quotaId === data.quotaId) return []
                if (quota._count.registrations >= quota.places) {
                    throw new Smorekopp('BAD PARAMETERS', 'Kvoten er full.')
                }

                await tx.eventRegistration.update({
                    where: { id: params.registrationId },
                    data: {
                        state: 'IN_QUOTA',
                        quotaId: data.quotaId,
                        waitingListVariantId: null,
                        promotedAt: registration.state === 'WAITING_LIST' ? new Date() : undefined,
                    },
                })
                await leaveOtherWaitingLists(tx, quota.variant, [registration.userId])
                const promotedByMove = await fixVariantPlaces(tx, variantId)

                // The pass fills the place the registration left, from the quotas after it in order,
                // and may take the registration itself back. Then the move did nothing.
                const moved = await tx.eventRegistration.findUniqueOrThrow({
                    where: { id: params.registrationId },
                    select: { quotaId: true, slot: { select: { start: true, end: true } } },
                })
                if (moved.quotaId !== data.quotaId) {
                    throw new Smorekopp(
                        'BAD PARAMETERS',
                        'En kvote foran har ledig plass og tar påmeldingen tilbake. Fyll den plassen først.'
                    )
                }
                const leftWaiting = registration.state === 'WAITING_LIST'
                if (leftWaiting && await someoneLacksSlot(tx, quota.variant)) {
                    throw new Smorekopp('BAD PARAMETERS', 'Ingen tidsluke er ledig.')
                }
                return leftWaiting ? [...promotedByMove, { ...registration, slot: moved.slot }] : promotedByMove
            }, registrationQueueTransaction)

            await notifyPromoted(prisma, eventId, promoted)
        },
    }),

    moveToSlot: defineOperation(eventRegistrationContract.moveToSlot, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            registrantId: (await registrationContext(prisma, params.registrationId)).userId,
        }),
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => await moveToSlot.internalCall({
            prisma,
            params: { ...params, asAdmin: false },
            data,
        }),
    }),

    moveToSlotAsAdmin: defineOperation(eventRegistrationContract.moveToSlotAsAdmin, {
        read: false,
        authorizerData: async ({ params, prisma }) => (
            await registrationOwnerAndAccess(prisma, params.registrationId)
        ).access,
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => await moveToSlot.internalCall({
            prisma,
            params: { ...params, asAdmin: true },
            data,
        }),
    }),

    /** For payments made outside the ledger, for example in person. */
    setManuallyPaid: defineOperation(eventRegistrationContract.setManuallyPaid, {
        read: false,
        authorizerData: async ({ params, prisma }) => (
            await registrationOwnerAndAccess(prisma, params.registrationId)
        ).access,
        operation: async ({ prisma, params, data }) => {
            const { variantId } = await registrationContext(prisma, params.registrationId)
            const variant = await prisma.eventVariant.findUniqueOrThrow({
                where: { id: variantId },
                select: { takesPayment: true },
            })
            if (data.manuallyPaid && !variant.takesPayment) {
                throw new Smorekopp('BAD PARAMETERS', 'Denne varianten tar ikke betaling.')
            }

            return await prisma.eventRegistration.update({
                where: { id: params.registrationId },
                data: { manuallyPaid: data.manuallyPaid },
                select: { id: true, manuallyPaid: true },
            })
        },
    }),

    /**
     * Someone not registered is turned away rather than registered on the spot. A second scan leaves
     * the first one standing, and says so in `alreadyAttended`.
     */
    registerAttendance: defineOperation(eventRegistrationContract.registerAttendance, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            ...await readEventAccess.internalCall({ prisma, params: { id: params.eventId } }),
            userId: params.registeredById,
        }),
        operation: async ({ prisma, params }): Promise<EventAttendanceScan> => {
            // With a place in several variants, the first one scanned counts.
            const existing = await prisma.eventRegistration.findFirst({
                where: { userId: params.userId, ...registrationsOfEvent(params.eventId) },
                orderBy: [{ state: 'asc' }, { id: 'asc' }],
                select: { id: true },
            })

            if (!existing) {
                throw new Smorekopp('NOT FOUND', 'Denne brukeren er ikke påmeldt arrangementet.')
            }

            // Only written while attendance is not taken, so of two scans at once the first one stands.
            const { count } = await prisma.eventRegistration.updateMany({
                where: { id: existing.id, attendedAt: null },
                data: { attendedAt: new Date(), attendanceRegisteredById: params.registeredById },
            })

            return {
                registration: await prisma.eventRegistration.findUniqueOrThrow({
                    where: { id: existing.id },
                    select: eventRegistrationAttendanceSelection,
                }),
                counts: await countAttendance(prisma, params.eventId),
                alreadyAttended: count === 0,
            }
        },
    }),

    /** For guests, who have no Omega-ID to scan, and for taking back a wrong scan. */
    setAttendance: defineOperation(eventRegistrationContract.setAttendance, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            ...(await registrationOwnerAndAccess(prisma, params.registrationId)).access,
            userId: params.registeredById,
        }),
        operation: async ({ prisma, params, data }): Promise<EventAttendanceRegistration> =>
            await writeAttendance(prisma, params.registrationId, data.attended, params.registeredById),
    }),

    readAttendanceCounts: defineOperation(eventRegistrationContract.readAttendanceCounts, {
        read: true,
        authorizerData: async ({ params, prisma }) => readEventAccess.internalCall({
            prisma,
            params: { id: params.eventId },
        }),
        operation: async ({ prisma, params }): Promise<EventAttendanceCounts> =>
            await countAttendance(prisma, params.eventId),
    }),

    readSlotAttendance: defineOperation(eventRegistrationContract.readSlotAttendance, {
        read: true,
        authorizerData: ({ params, prisma }) => readEventAccessOfVariant(prisma, params.variantId),
        operation: async ({ prisma, params }): Promise<SlotAttendance> => {
            const variant = await prisma.eventVariant.findUniqueOrThrow({
                where: { id: params.variantId },
                select: {
                    attendanceFinishedAt: true,
                    slots: {
                        orderBy: { start: 'asc' },
                        select: {
                            id: true,
                            start: true,
                            end: true,
                            registration: { select: eventRegistrationAttendanceSelection },
                        },
                    },
                },
            })
            return { finishedAt: variant.attendanceFinishedAt, slots: variant.slots }
        },
    }),

    /**
     * Finishes the attendance of a slotted variant, so that those with a place who are not marked as
     * having come did not come, or takes that back. It gives no dots. Finishing it again keeps when
     * it was first finished.
     */
    setAttendanceFinished: defineOperation(eventRegistrationContract.setAttendanceFinished, {
        read: false,
        authorizerData: ({ params, prisma }) => readEventAccessOfVariant(prisma, params.variantId),
        operation: async ({ prisma, params, data }) => {
            const variant = await prisma.eventVariant.findUniqueOrThrow({
                where: { id: params.variantId },
                select: { registrationType: true },
            })
            if (variant.registrationType !== 'SLOTTED') {
                throw new Smorekopp('BAD PARAMETERS', 'Bare oppmøtet til en variant med tidsluker fullføres.')
            }
            // The type again, since a variant without registrations may be made a list meanwhile.
            await prisma.eventVariant.updateMany({
                where: {
                    id: params.variantId,
                    registrationType: 'SLOTTED',
                    ...(data.finished ? { attendanceFinishedAt: null } : {}),
                },
                data: { attendanceFinishedAt: data.finished ? new Date() : null },
            })
        },
    }),

    /**
     * The registrations with a place whose user did not show up and has no dot for that yet. Guests have
     * no user to give a dot.
     */
    readNotAttended: defineOperation(eventRegistrationContract.readNotAttended, {
        read: true,
        authorizerData: async ({ params, prisma }) => readEventAccess.internalCall({
            prisma,
            params: { id: params.eventId },
        }),
        operation: async ({ prisma, params }): Promise<EventRegistrationNotAttended[]> => {
            const registrations = await prisma.eventRegistration.findMany({
                where: {
                    ...notAttendedFilter(params.eventId),
                    user: { dots: { none: noShowDotsOf(params.eventId) } },
                },
                orderBy: orderByOf(queueSegmentOrder(REGISTRATION_READER_TYPE.REGISTRATIONS)),
                select: eventRegistrationNotAttendedSelection,
            })
            return registrations.flatMap(registration => (
                registration.user ? [{ ...registration, user: registration.user }] : []
            ))
        },
    }),

    /**
     * Gives a dot to someone registered to the event, for what it was given for there, with the name of
     * the event appended to the reason. It takes the admin level of the event rather than DOTS_ADMIN, so
     * the ones running an event may punish what happened at it, and only that. One for not showing up is
     * given once, from when the event starts, to one with a place who did not show up, as
     * `createDotsForNonattendingUsers` gives them.
     */
    createDot: defineOperation(eventRegistrationContract.createDot, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            ...await readEventAccess.internalCall({ prisma, params: { id: params.eventId } }),
            userId: params.accuserId,
        }),
        transaction: 'OPENS',
        operation: async ({ prisma, params, data: { eventReason, ...data } }) => await prisma.$transaction(async tx => {
            await lockEvent(tx, params.eventId)
            if (!await allRegistered(tx, params.eventId, [params.userId])) {
                throw new Smorekopp('DISSALLOWED', 'Denne brukeren er ikke påmeldt arrangementet.')
            }
            const event = await readEventOfDots(tx, params.eventId)
            if (eventReason === 'NO_SHOW') {
                assertStarted(event)
                if (!await allRegistered(tx, params.eventId, [params.userId], notAttendedFilter(params.eventId))) {
                    throw new Smorekopp('BAD DATA', 'Denne brukeren møtte opp, eller hadde ikke plass på arrangementet.')
                }
                if (await someHaveNoShowDot(tx, params.eventId, [params.userId])) {
                    throw new Smorekopp('DUPLICATE', 'Denne brukeren har allerede fått prikker for ikke å ha møtt opp.')
                }
            }
            return await dotOperations.internal.createInternal.internalCall({
                prisma: tx,
                params: { accuserId: params.accuserId },
                data: {
                    ...data,
                    userId: params.userId,
                    event: { id: event.id, name: event.name, reason: eventReason ?? null },
                },
            })
        }, registrationQueueTransaction),
    }),

    /**
     * Gives everyone in the list a dot of the same value for not showing up to the event, as
     * `createDot` gives one. Each of them must have held a place and not shown up (see
     * `readNotAttended`), or none get a dot. Nor do they before the event has started, or when one of them
     * has a dot for it already, which is read under the event's lock, so that two who press at once do not
     * both give them. The value is capped, since this hands out dots by the dozen.
     */
    createDotsForNonattendingUsers: defineOperation(eventRegistrationContract.createDotsForNonattendingUsers, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            ...await readEventAccess.internalCall({ prisma, params: { id: params.eventId } }),
            userId: params.accuserId,
        }),
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => await prisma.$transaction(async tx => {
            await lockEvent(tx, params.eventId)
            if (!await allRegistered(tx, params.eventId, data.userIds)) {
                throw new Smorekopp('DISSALLOWED', 'Noen av brukerne er ikke påmeldt arrangementet.')
            }
            const event = await readEventOfDots(tx, params.eventId)
            assertStarted(event)
            if (!await allRegistered(tx, params.eventId, data.userIds, notAttendedFilter(params.eventId))) {
                throw new Smorekopp('BAD DATA', 'Noen av brukerne møtte opp, eller hadde ikke plass på arrangementet.')
            }
            if (await someHaveNoShowDot(tx, params.eventId, data.userIds)) {
                throw new Smorekopp(
                    'DUPLICATE',
                    'Noen av brukerne har allerede fått prikker for ikke å ha møtt opp. Last siden på nytt.'
                )
            }
            return await dotOperations.internal.createManyInternal.internalCall({
                prisma: tx,
                params: { accuserId: params.accuserId },
                data: { ...data, event: { id: event.id, name: event.name, reason: 'NO_SHOW' } },
            })
        }, registrationQueueTransaction),
    }),

    /**
     * Pays for a registration with a place, at the price of its variant: `amountFromBalance` from
     * the payer's ledger balance, the rest via `provider`, which is only required when the balance
     * doesn't cover the price.
     */
    createPayment: defineOperation(eventRegistrationContract.createPayment, {
        read: false,
        authorizerData: ({ params }) => ({
            userId: params.userId,
            callerId: params.paidById,
        }),
        transaction: 'OPENS',
        operation: async ({ prisma, params, data, caller }): Promise<{ payment: ExpandedPayment | null }> => {
            const variant = await resolveVariant(prisma, params.eventId, params.variantId)
            const registrationOfPayer = { userId: params.userId, ...registrationsOfVariant(variant.id) }
            const found = await prisma.eventRegistration.findFirst({ where: registrationOfPayer, select: { id: true } })
            if (!found) {
                throw new Smorekopp('NOT FOUND', 'Fant ingen påmelding å betale for.')
            }

            const funds = variant.price
            if (!variant.takesPayment || !funds) {
                throw new Smorekopp('BAD PARAMETERS', 'Dette arrangementet krever ikke betaling.')
            }

            const event = await prisma.event.findUniqueOrThrow({
                where: { id: params.eventId },
                select: { name: true, ledgerAccountId: true },
            })
            const destinationAccountId = event.ledgerAccountId
            if (!destinationAccountId) {
                throw new Smorekopp('SERVER ERROR', 'Arrangementet er ikke knyttet til en konto å betale til.')
            }

            if (params.amountFromBalance > funds) {
                throw new Smorekopp('BAD PARAMETERS', 'Beløpet fra kontosaldo kan ikke overstige prisen.')
            }
            const shortfall = funds - params.amountFromBalance

            if (shortfall > 0 && !data.provider) {
                throw new Smorekopp('BAD PARAMETERS', 'Betalingsmetode må oppgis.')
            }

            let payment: ExpandedPayment | undefined
            const transaction: ExpandedLedgerTransaction = await prisma.$transaction(async tx => {
                // Locks the registration row so concurrent payment attempts for it serialize
                // instead of racing the existingAttempt check below. The registration is read under
                // the lock, since it may have been removed or lost its place while this waited.
                await tx.$queryRaw`SELECT id FROM "EventRegistration" WHERE id = ${found.id} FOR UPDATE`
                const locked = await tx.eventRegistration.findFirst({ where: { id: found.id, ...registrationOfPayer } })
                if (!locked) {
                    throw new Smorekopp('NOT FOUND', 'Fant ingen påmelding å betale for.')
                }
                const registration = withPaymentDeadline(locked, variant)

                if (registration.manuallyPaid) {
                    throw new Smorekopp('BAD PARAMETERS', 'Denne påmeldingen er allerede betalt.')
                }

                // Enforced here too, since the UI gate doesn't stop a direct call.
                if (registration.state === 'WAITING_LIST') {
                    throw new Smorekopp('BAD PARAMETERS', 'Du står på ventelisten og kan ikke betale før du får en plass.')
                }

                const now = new Date()
                if (
                    !variant.paymentStart || !registration.paymentDeadline
                    || now < variant.paymentStart || now > registration.paymentDeadline
                ) {
                    throw new Smorekopp('BAD PARAMETERS', 'Betalingsperioden for dette arrangementet er ikke åpen.')
                }

                const existingAttempt = await tx.ledgerTransaction.findFirst({
                    where: {
                        eventRegistrationId: registration.id,
                        state: { in: ['PENDING', 'SUCCEEDED'] },
                    },
                })
                if (existingAttempt?.state === 'SUCCEEDED') {
                    throw new Smorekopp('BAD PARAMETERS', 'Denne påmeldingen er allerede betalt.')
                }
                if (existingAttempt) {
                    // The registrant may always replace a pending attempt, even one an admin
                    // started for them. Anyone else has to wait until the ledger sweeper cancels it.
                    if (params.paidById !== params.userId) {
                        throw new Smorekopp('BAD PARAMETERS', 'Denne påmeldingen har allerede en betaling under behandling.')
                    }
                    // Cancel it, so a late webhook can't complete it. Internal, since the outer
                    // authorizer already allows this caller to pay for the registration.
                    await ledgerTransactionOperations.cancel.internalCall({
                        params: { id: existingAttempt.id },
                        prisma: tx,
                    })
                }

                if (shortfall > 0) {
                    const paymentParams = {
                        funds: shortfall,
                        manualFees: data.manualFees,
                        descriptionLong: `Betaling for påmelding til ${event.name}`,
                        descriptionShort: 'Arrangement',
                    }
                    payment = data.provider === 'MANUAL'
                        ? await paymentOperations.createManual({ params: paymentParams, prisma: tx, caller })
                        : await paymentOperations.create({ params: paymentParams, prisma: tx, caller })
                }

                // Outer authorizer (eventRegistrationContract.createPayment) already covers
                // whether this caller may pay for params.userId's registration, which
                // read's own ownership check would otherwise re-reject an admin for.
                const payerAccount = params.amountFromBalance > 0
                    ? await ledgerAccountOperations.read.internalCall({
                        params: { userId: params.userId },
                        prisma: tx,
                    })
                    : undefined

                return await ledgerTransactionOperations.create({
                    params: {
                        purpose: 'EVENT_PAYMENT',
                        ledgerEntries: [
                            { ledgerAccountId: destinationAccountId, funds },
                            ...(payerAccount
                                ? [{ ledgerAccountId: payerAccount.id, funds: -params.amountFromBalance }]
                                : []),
                        ],
                        paymentId: payment?.id,
                        eventRegistrationId: registration.id,
                        description: data.provider === 'MANUAL' ? data.description : undefined,
                    },
                    prisma: tx,
                    caller,
                })
            })

            // Returns the live clientSecret. If starting the payment fails, initiate cancels the
            // attempt so the registration can be paid for again.
            return {
                payment: await ledgerTransactionOperations.initiate.internalCall({
                    params: { id: transaction.id, paidById: params.paidById },
                }),
            }
        },
    }),

    internal: { register, unregister, remove, moveToSlot, removeAllOfVariant, releaseSlots, takeSlots },
} as const

/**
 * The variant a registration goes to: the one named, which must be the event's, or the event's only
 * one. With its quotas in fill order and what the event allows.
 */
async function resolveVariant(prisma: Prisma.TransactionClient, eventId: number, variantId: number | undefined) {
    return chooseVariant(
        await prisma.eventVariant.findMany({
            where: variantsNamed(eventId, variantId),
            orderBy: eventVariantOrder,
            select: {
                id: true,
                eventId: true,
                registrationType: true,
                registrationStart: true,
                registrationEnd: true,
                takesPayment: true,
                price: true,
                paymentStart: true,
                paymentEnd: true,
                event: {
                    select: {
                        waitingList: true,
                        allowRegistrationInMultipleVariants: true,
                        requiresPhoneNumber: true,
                        kind: true,
                        eventStart: true,
                        ...requiredLinkedEventSelection,
                    },
                },
                quotas: {
                    orderBy: eventQuotaOrder,
                    select: { id: true, places: true, _count: { select: { registrations: true } } },
                },
            },
        }),
        variantId,
    )
}

type ResolvedVariant = Awaited<ReturnType<typeof resolveVariant>>

/** The slot a registration is to hold, which only a slotted variant has, and which must be free. */
async function pickedSlot(tx: Prisma.TransactionClient, variant: ResolvedVariant, slotId: number | null | undefined) {
    if (slotId === undefined || slotId === null) return null
    if (variant.registrationType !== 'SLOTTED') {
        throw new Smorekopp('BAD PARAMETERS', 'Varianten har ikke tidsluker.')
    }
    await assertSlotFree(tx, variant.id, slotId)
    return slotId
}

/**
 * Refuses a slot of another variant and a slot someone holds. Run it under `lockEvent`, which every
 * change to who holds a slot takes, so of two who pick the same slot at once the second is told
 * here that it is taken. The unique slot of a registration holds it in the database too.
 */
async function assertSlotFree(tx: Prisma.TransactionClient, variantId: number, slotId: number) {
    const slot = await tx.eventSlot.findUnique({
        where: { id: slotId },
        select: { variantId: true, registration: { select: { id: true } } },
    })
    if (slot?.variantId !== variantId) {
        throw new Smorekopp('BAD PARAMETERS', 'Tidsluken hører ikke til varianten.')
    }
    if (slot.registration) {
        throw new Smorekopp('BAD PARAMETERS', 'Tidsluken er tatt. Velg en annen.')
    }
}

/**
 * On a slotted variant a registration with a place holds the slot it picked, so it may not be
 * seated without one, and one that picked a slot may not be left waiting.
 */
function assertHoldsPickedSlot(
    variant: ResolvedVariant,
    registration: { state: EventRegistrationState },
    slotId: number | null,
) {
    if (variant.registrationType !== 'SLOTTED') return
    if (registration.state === 'IN_QUOTA' && slotId === null) {
        throw new Smorekopp('BAD PARAMETERS', 'Det er ledige tidsluker. Velg en av dem.')
    }
    if (registration.state === 'WAITING_LIST' && slotId !== null) {
        throw new Smorekopp(
            'BAD PARAMETERS',
            'Ingen av kvotene med ledig plass er åpne for deg, så du kan bare stå på venteliste.'
        )
    }
}

/** The visibilities of the quotas of the variant `resolveVariant` chooses. */
async function readVariantQuotaVisibilities(
    prisma: Prisma.TransactionClient,
    eventId: number,
    variantId: number | undefined,
) {
    return chooseVariant(
        await prisma.eventVariant.findMany({
            where: variantsNamed(eventId, variantId),
            select: { quotas: { select: { visibility: { include: visibilityIncluder } } } },
        }),
        variantId,
    ).quotas.map(quota => toMatrix(quota.visibility))
}

/** A registrant, as a user or as a guest. */
type Registrant = { userId: number } | { contactId: number, note: string }

/**
 * One registration per user per variant, and, unless the event allows it, no place in one variant
 * while holding a place in another. The database holds these per quota and per waiting list, not
 * across them, so they are checked here, under the event lock.
 */
async function assertMayJoin(tx: Prisma.TransactionClient, variant: ResolvedVariant, userId: number) {
    const existing = await tx.eventRegistration.findFirst({
        where: { userId, ...registrationsOfVariant(variant.id) },
        select: { id: true },
    })
    if (existing) {
        throw new Smorekopp('DUPLICATE', 'Brukeren er allerede påmeldt denne varianten av arrangementet.')
    }
    if (variant.event.allowRegistrationInMultipleVariants) return

    const seatedElsewhere = await tx.eventRegistration.findFirst({
        where: { userId, ...seatedInEvent(variant.eventId) },
        select: { id: true },
    })
    if (seatedElsewhere) {
        throw new Smorekopp('BAD PARAMETERS', 'Brukeren har allerede plass i en annen variant av arrangementet.')
    }
}

/** How long the user's dots push the registration start back for them, in milliseconds; bans throw. */
async function delayOf(prisma: PrismaPossibleTransaction<false>, userId: number) {
    const punishment = await readDotPunishmentOfUser.internalCall({ params: { userId }, prisma })
    if (punishment.type === 'ban') {
        throw new Smorekopp('BAD PARAMETERS', 'Du har for mange prikker til å melde deg på arrangementer.')
    }
    return punishment.type === 'timeout' ? punishment.punishmentMinutes * 60 * 1000 : 0
}

/** The variant takes registration and is open now for the user. That they pass one of its quotas is the authorizer's. */
function assertOpenForUser(variant: ResolvedVariant, delayMs: number) {
    if (!variant.quotas.some(quota => quota.places > 0)) {
        throw new Smorekopp('BAD PARAMETERS', 'Arrangementet har ikke påmelding.')
    }
    const now = Date.now()
    const opensAt = variant.registrationStart.getTime() + delayMs
    if (variant.registrationEnd.getTime() < now) {
        throw new Smorekopp('BAD PARAMETERS', 'Påmeldingen er stengt.')
    }
    if (opensAt > now) {
        throw new Smorekopp('BAD PARAMETERS', delayMs > 0
            ? `Du har prikker og kan derfor først melde deg på ${displayDate(new Date(opensAt))}.`
            : 'Påmeldingen har ikke åpnet ennå.')
    }
}

async function assertHasRequiredPhoneNumber(
    tx: Prisma.TransactionClient,
    event: ResolvedVariant['event'],
    userId: number,
) {
    if (!event.requiresPhoneNumber) return
    const { mobile } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { mobile: true } })
    if (!mobile) {
        throw new Smorekopp(
            'BAD PARAMETERS',
            'Du må legge inn mobilnummeret ditt på profilen din for å melde deg på dette arrangementet.'
        )
    }
}

/**
 * Joins the waiting list of the variant and lets `fixVariantPlaces` seat the registration if a
 * place is free, in the slot it picked on a slotted variant. Left waiting at an event without a
 * waiting list, it is refused instead.
 */
async function joinVariant(
    tx: Prisma.TransactionClient,
    variant: ResolvedVariant,
    registrant: Registrant,
    slotId: number | null,
) {
    const created = await tx.eventRegistration.create({
        data: { state: 'WAITING_LIST', waitingListVariantId: variant.id, ...registrant },
    })
    // With every quota exactly full nothing can move, which is every sign-up once an event has filled.
    // The pass would read all the registrations of the variant to find that out.
    if (variant.quotas.every(quota => quota._count.registrations === quota.places)
        && !await someoneLacksSlot(tx, variant)) {
        if (!variant.event.waitingList) throw new Smorekopp('BAD PARAMETERS', 'Arrangementet er fullt.')
        assertHoldsPickedSlot(variant, created, slotId)
        return { registration: created, promoted: [] }
    }
    const promoted = await fixVariantPlaces(tx, variant.id, { joining: { id: created.id, slotId } })
    const registration = await tx.eventRegistration.findUniqueOrThrow({ where: { id: created.id } })
    assertHoldsPickedSlot(variant, registration, slotId)
    if (registration.state === 'WAITING_LIST' && !variant.event.waitingList) {
        throw new Smorekopp('BAD PARAMETERS', 'Arrangementet er fullt.')
    }
    return { registration, promoted }
}

/**
 * Whether someone with a place on a slotted variant holds no slot, as one registered by a server of the
 * release before slots does. The place-fixing pass gives them one.
 */
async function someoneLacksSlot(
    tx: Prisma.TransactionClient,
    variant: Pick<ResolvedVariant, 'id' | 'registrationType'>,
) {
    if (variant.registrationType !== 'SLOTTED') return false
    return await tx.eventRegistration.count({ where: { quota: { variantId: variant.id }, slotId: null } }) > 0
}

/**
 * An administrator seats the registrant in the quota they name, or the first with a place,
 * regardless of visibility, and on a slotted variant in the slot they name.
 */
async function placeAsAdmin(
    tx: Prisma.TransactionClient,
    variant: ResolvedVariant,
    registrant: Registrant,
    quotaId: number | null,
    slotId: number | null,
) {
    const hasPlace = (quota: ResolvedVariant['quotas'][number]) => quota._count.registrations < quota.places
    const named = quotaId === null ? undefined : variant.quotas.find(quota => quota.id === quotaId)
    if (quotaId !== null && !named) {
        throw new Smorekopp('BAD PARAMETERS', 'Kvoten hører ikke til varianten.')
    }
    if (named && !hasPlace(named)) {
        throw new Smorekopp('BAD PARAMETERS', 'Kvoten er full.')
    }
    const quota = named ?? variant.quotas.find(hasPlace)
    if (!quota) return await joinVariant(tx, variant, registrant, slotId)

    assertHoldsPickedSlot(variant, { state: 'IN_QUOTA' }, slotId)
    const registration = await tx.eventRegistration.create({
        data: { state: 'IN_QUOTA', quotaId: quota.id, slotId, ...registrant },
    })
    await leaveOtherWaitingLists(tx, variant, ['userId' in registrant ? registrant.userId : null])
    return { registration, promoted: await fixVariantPlaces(tx, variant.id) }
}

/** The event and variant a registration belongs to, through its quota or its waiting list, and its user. */
async function registrationContext(prisma: PrismaPossibleTransaction<false>, registrationId: number) {
    const registration = await prisma.eventRegistration.findUniqueOrThrow({
        where: { id: registrationId },
        select: {
            userId: true,
            waitingListVariant: { select: { id: true, eventId: true } },
            quota: { select: { variant: { select: { id: true, eventId: true } } } },
        },
    })
    const variant = registration.quota?.variant ?? registration.waitingListVariant
    if (!variant) {
        throw new Smorekopp('SERVER ERROR', 'Påmeldingen hører verken til en kvote eller en venteliste.')
    }
    return { userId: registration.userId, eventId: variant.eventId, variantId: variant.id }
}

async function registrationOwnerAndAccess(prisma: PrismaPossibleTransaction<false>, registrationId: number) {
    const { userId, eventId } = await registrationContext(prisma, registrationId)
    return { userId, access: await readEventAccess.internalCall({ prisma, params: { id: eventId } }) }
}

async function countAttendance(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number
): Promise<EventAttendanceCounts> {
    const [attended, total, attendedFromWaitingList] = await Promise.all([
        prisma.eventRegistration.count({ where: { ...seatedInEvent(eventId), attendedAt: { not: null } } }),
        prisma.eventRegistration.count({ where: seatedInEvent(eventId) }),
        prisma.eventRegistration.count({ where: { ...waitingInEvent(eventId), attendedAt: { not: null } } }),
    ])

    return { attended, total, attendedFromWaitingList }
}

async function writeAttendance(
    prisma: PrismaPossibleTransaction<false>,
    registrationId: number,
    attended: boolean,
    registeredById: number
) {
    // Saving a box that was already ticked keeps when they showed up and who let them in.
    await prisma.eventRegistration.updateMany({
        where: attended ? { id: registrationId, attendedAt: null } : { id: registrationId },
        data: attended
            ? { attendedAt: new Date(), attendanceRegisteredById: registeredById }
            : { attendedAt: null, attendanceRegisteredById: null },
    })

    return await prisma.eventRegistration.findUniqueOrThrow({
        where: { id: registrationId },
        select: eventRegistrationAttendanceSelection,
    })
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

function assertStarted(event: { eventStart: Date, eventEnd: Date }) {
    if (hasStarted(event)) return
    throw new Smorekopp('BAD DATA', 'Arrangementet har ikke startet, så ingen kan få prikker for ikke å ha møtt opp ennå.')
}

function variantsNamed(eventId: number, variantId: number | undefined): Prisma.EventVariantWhereInput {
    return { eventId, ...(variantId === undefined ? {} : { id: variantId }) }
}

function chooseVariant<Variant>(variants: Variant[], variantId: number | undefined) {
    if (variants.length === 0) {
        throw new Smorekopp(
            'BAD PARAMETERS',
            variantId === undefined ? 'Arrangementet har ikke påmelding.' : 'Varianten hører ikke til arrangementet.'
        )
    }
    if (variants.length > 1) {
        throw new Smorekopp('BAD PARAMETERS', 'Arrangementet har flere varianter. Velg én.')
    }
    return variants[0]
}

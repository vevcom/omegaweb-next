import '@ow-server-only'
import { hasNoAdministrators } from './auth'
import { eventContract, eventInternalContract } from './contract'
import { archivedEvents, currentEvents } from './archive'
import { assertSeenThroughQuotas, linksEvent, readEventAccess, readLinkedEvent, setsCompany } from './access'
import { requiredLinkedEventProblems } from './setupChecks'
import { eventSetupCheckedOf } from './setupDraft'
import { eventSearchOptions } from './searchOptions'
import { registrationQueueTransaction } from './registration/constants'
import { lockEvent, registrationsOfEvent } from './registration/queue'
import { fixVariantPlaces, notifyPromoted } from './registration/fixState'
import {
    lockRequiredLinkedEvent,
    requiredLinkedEventIdOf,
    requiredLinkedEventSelection,
} from './registration/linkedEventSeat'
import { isToldOf, notifySlotChanges } from './registration/notifySlotChanges'
import {
    eventArchivePageOrder,
    eventCompanySelection,
    eventLinkOmitted,
    eventListSelection,
    eventQuotaOrder,
    eventVariantOrder,
    eventVariantSummarySelection,
    linkableEventSelection,
} from './constants'
import { eventVariantOperations } from './variants/operations'
import { eventQuotaOperations } from './quotas/operations'
import { placesOf } from './quotas/placesOf'
import { eventSlotOperations } from './slots/operations'
import { slotsOfSchedule } from './slots/schedule'
import { slotScheduleSelection } from './slots/constants'
import { eventNotificationOperations } from './notifications/operations'
import { eventKinds } from './kinds'
import { firstVariantSetup } from './firstSetup'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventHomePages } from '@/pageKits/events/homePages'
import { eventPageKit } from '@/pageKits/events/kit'
import { eventHomeRoutes } from '@/pageKits/events/routesOfEvent'
import { getLocationMapData } from '@/lib/maps/locationMap'
import { ServiceError } from '@/services/error'
import { missingOf } from '@/services/softCheck'
import { defineOperation, defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import { displayDate } from '@/lib/dates/displayDate'
import { reserveId } from '@/lib/reserveId'
import { cmsImageOperations } from '@/cms/images/operations'
import { implementCmsImageUpdate } from '@/cms/images/implement'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { availableNotificationMethodIncluder } from '@/services/notifications/channels/subservice/constants'
import { implementSearchOperation } from '@/services/search/implement'
import { resolveAccountOwnership } from '@/services/ledger/accounts/ownership'
import { validTransactionFilter } from '@/services/ledger/transactions/constants'
import { implementVisibilityRead, toMatrix, visibilityIncluder } from '@/services/visibility/implement'
import type { PromotedRegistration } from './registration/fixState'
import type { VariantStatistics } from './statistics'
import type { SlotChange } from './slots/types'
import type { Event, EventKind, EventTag, Prisma } from '@/prisma-generated-pn-types'
import type { EventExpanded, LinkableEvent, LinkedEvent } from './types'
import type { SearchFindArgs } from '@/services/search/implement'
import type { EventPages } from '@/pageKits/events/config'

const DAY_MS = 1000 * 60 * 60 * 24

// A new event has no time yet, and the database requires one. Start and end both land here, at the
// same instant, which `hasNoTime` reads as no time. A week ahead keeps the draft on the list of
// coming events until someone sets them.
const UNSET_EVENT_TIME_OFFSET_MS = 7 * DAY_MS

// Administers nothing, so a draft from just a name is its creator's until someone is chosen.
const NO_ADMINISTRATORS = [{ conditions: [] }]

// Who administrates an event is changed with the event, by saving its setup.
const adminVisibility = implementVisibilityRead(eventContract.adminVisibility, {
    authorizerData: ({ prisma, implementationParams }) => readEventAccess.internalCall({
        prisma,
        params: { id: implementationParams.id },
    }),
    readVisibility: async ({ prisma, implementationParams, include }) => (
        await prisma.event.findUniqueOrThrow({
            where: { id: implementationParams.id },
            select: { visibilityAdmin: { include } },
        })
    ).visibilityAdmin,
})

/** The event, which is not found when kinds are given and it is of none of them, as under pages that do not show it. */
const read = defineOperation(eventContract.read, {
    read: true,
    authorizerData: ({ params, prisma }) => readEventAccess.internalCall({ prisma, params: { id: params.id } }),
    operation: async ({ prisma, params }) => {
        const event = await prisma.event.findUniqueOrThrow({
            where: {
                id: params.id,
                kind: { in: params.kinds },
            },
            omit: eventLinkOmitted,
            include: {
                locationMap: true,
                coverImage: {
                    include: {
                        image: { include: expandedImageIncluder }
                    }
                },
                paragraph: true,
                eventTagEvents: {
                    include: {
                        tag: true
                    }
                },
                hostedByCommittee: { select: { id: true, name: true, shortName: true } },
                company: eventCompanySelection,
                ledgerAccount: { select: { id: true, name: true } },
                notificationChannel: { include: availableNotificationMethodIncluder },
                infoNotificationChannel: { include: availableNotificationMethodIncluder },
                generalNotificationChannel: { include: availableNotificationMethodIncluder },
                variants: {
                    select: {
                        ...eventVariantSummarySelection,
                        slotSchedule: { select: slotScheduleSelection },
                        quotas: {
                            select: {
                                ...eventVariantSummarySelection.quotas.select,
                                visibility: { include: visibilityIncluder },
                            },
                            orderBy: eventQuotaOrder,
                        },
                    },
                    orderBy: eventVariantOrder,
                },
            }
        })

        const expanded = withTagsAndVariantSummary(event)
        return {
            ...expanded,
            variants: expanded.variants.map(variant => ({
                ...variant,
                quotas: variant.quotas.map(({ visibility, ...quota }) => ({ ...quota, visibility: toMatrix(visibility) })),
            })),
        }
    }
})

/**
 * Writes the event's own fields, taken as an authorized operation has parsed them. `updateName`
 * and `saveSetup` end here.
 */
const updateFields = defineSubOperation(eventInternalContract.updateFields, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params, data: { tagIds, locationMap, notifyAboutChange, ...data } }) => {
        const event = await prisma.event.findUniqueOrThrow({
            where: { id: params.id },
            include: { locationMap: true },
        })

        if ((data.eventStart ?? event.eventStart) > (data.eventEnd ?? event.eventEnd)) {
            throw new ServiceError('BAD PARAMETERS', 'Arrangementet må jo starte før det slutter')
        }
        if (data.requiresLinkedEventSeat && !eventKinds[event.kind].linksTo) {
            throw new ServiceError('BAD PARAMETERS', 'Bare et speedintervju kan kreve plass på en bedriftspresentasjon.')
        }

        let mapUpdate: Prisma.EventLocationMapUpdateOneWithoutEventNestedInput | undefined
        if (locationMap) {
            const mapData = getLocationMapData(locationMap)
            mapUpdate = { upsert: { create: mapData, update: mapData } }
        } else if (locationMap === null && event.locationMap) {
            mapUpdate = { delete: true }
        }

        const updatedEvent = await prisma.event.update({
            where: { id: params.id },
            omit: eventLinkOmitted,
            data: {
                ...data,
                locationMap: mapUpdate,
                // Set here since prisma leaves it when no field of the event's own changes, and a
                // save of its variants or administrators alone is a save of the event too.
                updatedAt: new Date(),
            },
        })
        await assertSeenThroughQuotas(prisma, params.id)
        if (data.name !== undefined && data.name !== event.name) {
            await eventNotificationOperations.internal.renameChannels.internalCall({
                prisma,
                params: { eventId: params.id },
                data: { name: data.name },
            })
        }
        if (tagIds) {
            await prisma.eventTagEvent.deleteMany({
                where: {
                    eventId: params.id,
                    NOT: {
                        tagId: {
                            in: tagIds
                        }
                    }
                }
            })

            await prisma.eventTagEvent.createMany({
                data: tagIds.map(tagId => ({
                    eventId: params.id,
                    tagId
                })),
                skipDuplicates: true
            })
        }
        if (data.hostedByCommitteeId) {
            await adoptHostAsAdministrators(prisma, params.id, event.visibilityAdminId, data.hostedByCommitteeId)
        }
        if (notifyAboutChange) {
            await eventNotificationOperations.internal.createInfoNotification.internalCall({
                prisma,
                params: { channelId: updatedEvent.infoNotificationChannelId },
                data: { ...changeNotice(updatedEvent), audience: { registeredForEventId: updatedEvent.id } },
            })
        }
        return updatedEvent
    },
})

/**
 * Links an event to the GROUP ledger account its registrations are paid into, replacing any
 * earlier link.
 */
const connectToLedgerAccount = defineOperation(eventContract.connectToLedgerAccount, {
    read: false,
    authorizerData: async ({ params, data, prisma }) => ({
        ...await readEventAccess.internalCall({ prisma, params: { id: params.id } }),
        accounts: [await resolveAccountOwnership(prisma, { ledgerAccountId: data.ledgerAccountId })],
    }),
    operation: async ({ prisma, params, data }) => {
        await assertGroupAccount(prisma, data.ledgerAccountId)

        return await prisma.event.update({
            where: { id: params.id },
            omit: eventLinkOmitted,
            data: { ledgerAccountId: data.ledgerAccountId },
        })
    },
})

export const eventOperations = {
    adminVisibility,

    /** Counts only, since those who administrate the event see the numbers without the people behind them. */
    readStatistics: defineOperation(eventContract.readStatistics, {
        read: true,
        authorizerData: ({ params, prisma }) => readEventAccess.internalCall({ prisma, params: { id: params.id } }),
        operation: async ({ prisma, params }): Promise<VariantStatistics[]> => {
            const variants = await prisma.eventVariant.findMany({
                where: { eventId: params.id },
                orderBy: { order: 'asc' },
                select: {
                    id: true,
                    name: true,
                    registrationStart: true,
                    takesPayment: true,
                    quotas: { select: { places: true } },
                },
            })
            const registrations = await prisma.eventRegistration.findMany({
                where: {
                    OR: [
                        { quota: { variant: { eventId: params.id } } },
                        { waitingListVariant: { eventId: params.id } },
                    ],
                },
                orderBy: { createdAt: 'asc' },
                select: {
                    createdAt: true,
                    state: true,
                    attendedAt: true,
                    manuallyPaid: true,
                    waitingListVariantId: true,
                    quota: { select: { variantId: true } },
                    ledgerTransactions: { where: validTransactionFilter, select: { id: true }, take: 1 },
                },
            })

            return variants.map(variant => {
                const ofVariant = registrations.filter(registration => (
                    (registration.quota?.variantId ?? registration.waitingListVariantId) === variant.id
                ))
                const inQuota = ofVariant.filter(registration => registration.state === 'IN_QUOTA')
                return {
                    id: variant.id,
                    name: variant.name,
                    registrationStart: variant.registrationStart,
                    places: placesOf(variant.quotas),
                    registeredAt: ofVariant.map(registration => registration.createdAt),
                    inQuota: inQuota.length,
                    lastSeatedAt: inQuota[inQuota.length - 1]?.createdAt ?? null,
                    waiting: ofVariant.length - inQuota.length,
                    paid: variant.takesPayment
                        ? inQuota.filter(registration => (
                            registration.manuallyPaid || registration.ledgerTransactions.length > 0
                        )).length
                        : null,
                    attended: inQuota.filter(registration => registration.attendedAt !== null).length,
                }
            })
        },
    }),

    create: defineOperation(eventContract.create, {
        read: false,
        authorizerData: async ({ params, data, prisma }) => ({
            callerId: params.createdById,
            setsCompany: await setsCompany(prisma, data.companyId),
        }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const eventStart = data.eventStart ?? new Date(Date.now() + UNSET_EVENT_TIME_OFFSET_MS)
            const eventEnd = data.eventEnd ?? eventStart
            if (eventStart > eventEnd) {
                throw new ServiceError('BAD PARAMETERS', 'Arrangementet må jo starte før det slutter')
            }
            if (data.takesPayment && !data.takesRegistration) {
                throw new ServiceError('BAD PARAMETERS', 'Kan ikke ta betaling uten påmelding')
            }

            if (!data.visibilityAdminRequirements && !data.hostedByCommitteeId && params.createdById === undefined) {
                throw new ServiceError('BAD PARAMETERS', 'Velg hvem som arrangerer eller kan administrere arrangementet')
            }
            const adminRequirements = data.visibilityAdminRequirements
                ?? (data.hostedByCommitteeId
                    ? await hostCommitteeAdminRequirements(prisma, data.hostedByCommitteeId)
                    : NO_ADMINISTRATORS)

            // The event and everything it owns are created together, so a failure leaves no
            // orphaned paragraph, image, visibility, variant or quota behind.
            const cmsParagraph = await cmsParagraphOperations.create.internalCall({
                data: {},
                prisma,
            })
            const cmsImage = await cmsImageOperations.create.internalCall({
                data: {},
                prisma,
            })
            const visibilityAdmin = await adminVisibility.internal.create.internalCall({
                data: { requirements: adminRequirements },
                prisma,
            })
            const id = await reserveId(prisma, 'Event')
            const channels = await eventNotificationOperations.internal.createChannels.internalCall({
                prisma,
                params: { eventId: id },
                data: { name: data.name, kind: data.kind },
            })

            // Scalar foreign keys, since prisma will not take an explicit id along with nested connects.
            const createdEvent = await prisma.event.create({
                data: {
                    id,
                    kind: data.kind,
                    name: data.name,
                    location: data.location,
                    locationMap: data.locationMap ? { create: getLocationMapData(data.locationMap) } : undefined,
                    eventStart,
                    eventEnd,
                    canBeViewedBy: data.canBeViewedBy ?? 'ALL',
                    hostedByCommitteeId: data.hostedByCommitteeId ?? undefined,
                    companyId: data.companyId ?? undefined,
                    waitingList: data.waitingList ?? false,
                    bindingRegistration: data.bindingRegistration ?? eventKinds[data.kind].firstSetup.bindingRegistration,
                    requiresPhoneNumber: data.requiresPhoneNumber ?? eventKinds[data.kind].firstSetup.requiresPhoneNumber,
                    allowRegistrationInMultipleVariants: data.allowRegistrationInMultipleVariants,
                    createdById: params.createdById,
                    cmsParagraphId: cmsParagraph.id,
                    coverImageId: cmsImage.id,
                    visibilityAdminId: visibilityAdmin.id,
                    ...channels,
                }
            })
            await prisma.eventTagEvent.createMany({
                data: (data.tagIds ?? []).map(tagId => ({
                    eventId: createdEvent.id,
                    tagId
                }))
            })

            if (data.takesRegistration) {
                const ofKind = firstVariantSetup(data.kind, { eventStart, eventEnd })
                const schedule = ofKind.slotSchedule
                if (ofKind.registrationType === 'SLOTTED' && !schedule) {
                    throw new ServiceError(
                        'BAD PARAMETERS',
                        'Sett når arrangementet er før det tar påmelding, så tidslukene kan legges etter det.'
                    )
                }
                const periodOfKind = data.registrationStart || data.registrationEnd ? null : ofKind.registrationPeriod
                const variant = await eventVariantOperations.internal.create.internalCall({
                    prisma,
                    params: { eventId: createdEvent.id },
                    data: {
                        name: 'Påmelding',
                        registrationType: ofKind.registrationType,
                        registrationStart: data.registrationStart ?? periodOfKind?.registrationStart ?? new Date(),
                        registrationEnd: data.registrationEnd
                            ?? periodOfKind?.registrationEnd
                            ?? new Date(Date.now() + DAY_MS),
                        takesPayment: data.takesPayment,
                        price: data.price,
                        paymentStart: data.paymentStart,
                        paymentEnd: data.paymentEnd,
                        requeueUnpaidRegistrations: data.requeueUnpaidRegistrations,
                    },
                })
                await eventQuotaOperations.internal.create.internalCall({
                    prisma,
                    params: { variantId: variant.id },
                    data: {
                        name: 'Påmelding',
                        places: data.places ?? (schedule ? slotsOfSchedule(schedule).length : 0),
                        visibilityRequirements: data.quotaVisibilityRequirements,
                    },
                })
                await eventSlotOperations.internal.saveSchedule.internalCall({
                    prisma,
                    params: { variantId: variant.id },
                    data: { schedule },
                })
            }
            const event = createdEvent

            // A new event is a draft. Subscribers hear of it once it is published (see setPublished).
            return event
        }
    }),

    read,

    /**
     * The event linked to this one, on the side it stands: `linkedEvent` is the one it links to and
     * `linkedFrom` the one that links to it. One the session may not see is given as none, so that a
     * draft is not given away by the event linked to it. Whether a seat on the linked event is
     * required is said only with the linked event, the one it is in force for.
     */
    readLinked: defineOperation(eventContract.readLinked, {
        read: true,
        authorizerData: ({ params, prisma }) => readEventAccess.internalCall({ prisma, params: { id: params.id } }),
        operation: async ({ prisma, params }, prismaWhereFilter): Promise<{
            linkedEvent: LinkedEvent | null,
            linkedFrom: LinkedEvent | null,
            requiresLinkedEventSeat: boolean,
        }> => {
            const linked = (side: Prisma.EventWhereInput) => readLinkedEvent(prisma, {
                AND: [side, prismaWhereFilter ?? {}],
            })
            const { requiresLinkedEventSeat } = await prisma.event.findUniqueOrThrow({
                where: { id: params.id },
                select: { requiresLinkedEventSeat: true },
            })
            const linkedEvent = await linked({ linkedFrom: { id: params.id } })
            return {
                linkedEvent,
                linkedFrom: await linked({ linkedEventId: params.id }),
                requiresLinkedEventSeat: linkedEvent !== null && requiresLinkedEventSeat,
            }
        },
    }),

    /**
     * The events the event may be linked to: of the kind it links to, not ended, and with no other
     * event linked to them. Only those the session administrates, since linking takes that.
     */
    readLinkable: defineOperation(eventContract.readLinkable, {
        read: true,
        operation: async ({ prisma, params }, prismaWhereFilter): Promise<LinkableEvent[]> => {
            const { kind } = await prisma.event.findUniqueOrThrow({ where: { id: params.id }, select: { kind: true } })
            const { linksTo } = eventKinds[kind]
            if (!linksTo) return []
            return await prisma.event.findMany({
                where: {
                    kind: linksTo,
                    ...currentEvents(),
                    AND: [
                        { OR: [{ linkedFrom: { is: null } }, { linkedFrom: { id: params.id } }] },
                        prismaWhereFilter ?? {},
                    ],
                },
                orderBy: [{ eventStart: 'asc' }, { id: 'asc' }],
                select: linkableEventSelection,
            })
        },
    }),

    readManyCurrent: defineOperation(eventContract.readManyCurrent, {
        read: true,
        operation: async ({ prisma, params }, prismaWhereFilter): Promise<EventExpanded[]> => {
            const events = await prisma.event.findMany({
                select: eventListSelection,
                where: {
                    ...currentEvents(),
                    name: {
                        contains: params.name,
                        mode: 'insensitive'
                    },
                    eventTagEvents: eventTagSelector(params.tags),
                    kind: { in: params.kinds },
                    companyId: params.companyId,
                    ...prismaWhereFilter
                },
                orderBy: {
                    eventStart: 'asc'
                }
            })
            return events.map(withTagsAndVariantSummary)
        }
    }),
    readManyArchivedPage: defineOperation(eventContract.readManyArchivedPage, {
        read: true,
        operation: async ({ prisma, params }, prismaWhereFilter): Promise<EventExpanded[]> => {
            const { page, details } = params.paging
            const events = await prisma.event.findMany({
                ...sortedPageSelection(page, eventArchivePageOrder, {
                    ...archivedEvents(),
                    name: {
                        contains: details.name,
                        mode: 'insensitive'
                    },
                    eventTagEvents: eventTagSelector(details.tags),
                    kind: { in: details.kinds },
                    companyId: details.companyId,
                    ...prismaWhereFilter
                }),
                select: eventListSelection,
            })
            return events.map(withTagsAndVariantSummary)
        }
    }),

    /**
     * The search for the event pages of a site, of which it may have several: the events of the kinds
     * they show, each linked to on the pages among them that show its kind. The archive is searched too only
     * when asked for. The latest are first, and only those the session may see are found, by the authorizer of
     * the lists above.
     */
    search: implementSearchOperation(eventContract.search, {
        options: eventSearchOptions,
        find: ({
            prisma, query, options, take, prismaWhereFilter, config
        }: SearchFindArgs<Prisma.EventWhereInput, EventPages[], typeof eventSearchOptions>) => prisma.event.findMany({
            take,
            select: {
                id: true,
                kind: true,
                name: true,
                eventStart: true,
                company: { select: { name: true } },
                coverImage: {
                    select: {
                        image: { include: expandedImageIncluder }
                    }
                }
            },
            where: {
                ...(options.includeArchive ? {} : currentEvents()),
                kind: { in: config.flatMap(pages => pages.config.kindsToShow) },
                // The visibility filter is an OR of its own, so the two are joined rather than spread together.
                AND: [
                    {
                        OR: [
                            { name: { contains: query, mode: 'insensitive' } },
                            { company: { name: { contains: query, mode: 'insensitive' } } },
                        ],
                    },
                    prismaWhereFilter ?? {},
                ],
            },
            orderBy: { eventStart: 'desc' },
        }),
        toSearchResult: (event, config) => ({
            key: `event-${event.id}`,
            href: eventPageKit.routes(
                config.find(pages => pages.config.kindsToShow.includes(event.kind)) ?? eventHomePages[event.kind]
            ).event(event).href,
            label: event.name,
            sublabel: [
                showsSeveralKinds(...config.map(pages => pages.config)) ? eventKinds[event.kind].name : null,
                event.company?.name ?? null,
                displayDate(event.eventStart, false),
            ].filter(part => part !== null).join(', '),
            image: event.coverImage.image,
        }),
    }),

    updateName: defineOperation(eventContract.updateName, {
        read: false,
        authorizerData: ({ params, prisma }) => readEventAccess.internalCall({ prisma, params: { id: params.id } }),
        transaction: 'RUNS_IN',
        operation: ({ prisma, params, data }) => updateFields.internalCall({ prisma, params, data }),
    }),

    /**
     * Saves everything the form on the event's page holds, as one change: if any of it is refused,
     * none of it is saved. The event's own fields, its variants and quotas, who administrates it
     * and the account it is paid into may each be left out. Each part is saved by the operation
     * that owns it. This one holds them together in one transaction.
     *
     * Those whose slot a new schedule changes are told of it each, once. When the change is to be
     * told to everyone registered too, they are told of it with their slot and the rest apart.
     */
    saveSetup: defineOperation(eventContract.saveSetup, {
        read: false,
        authorizerData: async ({ params, data, prisma }) => ({
            ...await readEventAccess.internalCall({ prisma, params: { id: params.id } }),
            setsCompany: await setsCompany(prisma, data.companyId, params.id),
            linksEvent: await linksEvent(prisma, data.linkedEventId),
        }),
        transaction: 'OPENS',
        operation: async ({
            prisma,
            params,
            data: { variants, adminRequirements, ledgerAccountSelection, basedOnUpdatedAt, notifyAboutChange, ...fields },
            caller,
        }) => {
            const event = await prisma.event.findUniqueOrThrow({
                where: { id: params.id },
                select: { visibilityAdminId: true, ledgerAccountId: true },
            })

            const { savedEvent, promoted, toldOfSlot } = await prisma.$transaction(async tx => {
                await lockEvent(tx, params.id)
                if (basedOnUpdatedAt) await assertNotSavedSince(tx, params.id, basedOnUpdatedAt)
                await lockLinkedEventOfSave(tx, params.id, {
                    ...fields,
                    removesEveryone: variants?.some(variant => variant.slotPlacing?.removeEveryone) ?? false,
                })
                // Linking takes access to the account, which the operation checks itself. It goes
                // first, so that it is judged by who administrates the event before this save.
                if (ledgerAccountSelection !== undefined && ledgerAccountSelection !== event.ledgerAccountId) {
                    await connectToLedgerAccount({
                        prisma: tx,
                        params,
                        data: { ledgerAccountId: ledgerAccountSelection },
                        caller,
                    })
                }
                if (adminRequirements) {
                    await adminVisibility.internal.update.internalCall({
                        prisma: tx,
                        params: { visibilityId: event.visibilityAdminId },
                        data: { requirements: adminRequirements },
                    })
                }
                const { variantIds, slotChanges } = variants
                    ? await eventVariantOperations.internal.saveSetup.internalCall({
                        prisma: tx,
                        params: { eventId: params.id },
                        data: { variants },
                    })
                    : { variantIds: [], slotChanges: [] }
                const changesToTell = slotChanges.filter(isToldOf)
                const usersToldOfSlot = changesToTell.flatMap(change => (change.userId === null ? [] : [change.userId]))
                // The event's own fields go last, since they are checked against its quotas as the save leaves them.
                const saved = await updateFields.internalCall({
                    prisma: tx,
                    params,
                    data: { ...fields, notifyAboutChange: notifyAboutChange && usersToldOfSlot.length === 0 },
                })
                if (notifyAboutChange && usersToldOfSlot.length > 0) {
                    await notifyOthersOfChange(tx, saved, usersToldOfSlot)
                }

                const promotedBySave: PromotedRegistration[] = []
                for (const variantId of variantIds) promotedBySave.push(...await fixVariantPlaces(tx, variantId))
                await assertPlacingKept(tx, slotChanges)
                return { savedEvent: saved, promoted: promotedBySave, toldOfSlot: changesToTell }
            }, registrationQueueTransaction)

            await notifyPromoted(prisma, params.id, promoted)
            await notifySlotChanges(
                prisma,
                params.id,
                toldOfSlot,
                notifyAboutChange ? changeNotice(savedEvent).message : null,
            )
            return savedEvent
        }
    }),

    connectToLedgerAccount,

    updateCmsCoverImage: implementCmsImageUpdate(eventContract.updateCmsCoverImage, {
        authorizerData: ({ prisma, implementationParams }) => (
            readEventAccess.internalCall({ prisma, params: { id: implementationParams.eventId } })
        ),
        ownershipCheck: isCoverImageOfEvent,
    }),

    /**
     * Publishes an event, or takes it back to being a draft. Publishing a draft tells the
     * subscribers to the event's own channel about it, those of them who may register through one
     * of its quotas as the quotas are when the notification is sent.
     */
    setPublished: defineOperation(eventContract.setPublished, {
        read: false,
        authorizerData: ({ params, prisma }) => readEventAccess.internalCall({ prisma, params: { id: params.id } }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }, prismaWhereFilter) => {
            // Taken before the check, so that a save under way is through and what it saved is what is checked. A draft
            // is made under it too, since a linking event requiring a seat on the event checks it under this lock.
            await lockEvent(prisma, params.id)
            if (data.published) {
                await lockRequiredLinkedEvent(prisma, params.id)
                await assertSeenThroughQuotas(prisma, params.id, { published: true })
                const problems = await publishProblemsOf(prisma, params.id, prismaWhereFilter)
                if (problems.length > 0) throw new ServiceError('BAD PARAMETERS', problems.join(' '))
            }
            const { count: flipped } = await prisma.event.updateMany({
                where: { id: params.id, published: !data.published },
                data: { published: data.published },
            })
            const event = await prisma.event.findUniqueOrThrow({ where: { id: params.id }, omit: eventLinkOmitted })

            if (data.published && flipped) {
                await eventNotificationOperations.internal.createOwnNotification.internalCall({
                    params: { channelId: event.notificationChannelId },
                    data: {
                        title: `Hvad der hender: ${event.name}`,
                        message: `${event.name}, 🕓 ${displayDate(event.eventStart, false)},📍 ${event.location}`,
                        url: eventHomeRoutes(event).event(event).href,
                        audience: { canRegisterForEventId: event.id },
                    },
                })
            }

            return event
        }
    }),

    /** What stands in the way of publishing the event as it is saved, as publishing it would be refused with. */
    readPublishProblems: defineOperation(eventContract.readPublishProblems, {
        read: true,
        authorizerData: ({ params, prisma }) => readEventAccess.internalCall({ prisma, params: { id: params.id } }),
        operation: ({ prisma, params }, prismaWhereFilter) => publishProblemsOf(prisma, params.id, prismaWhereFilter),
    }),

    destroy: defineOperation(eventContract.destroy, {
        read: false,
        authorizerData: ({ params, prisma }) => readEventAccess.internalCall({ prisma, params: { id: params.id } }),
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => {
            const linkedFrom = await prisma.$transaction(
                tx => destroyEvent(tx, params.id),
                registrationQueueTransaction,
            )
            if (linkedFrom) await notifyPromoted(prisma, linkedFrom.id, linkedFrom.promoted)
        }
    }),

    updateParagraphContent: cmsParagraphOperations.updateContent.implement(eventContract.updateParagraphContent, {
        authorizerData: ({ implementationParams, prisma }) => readEventAccess.internalCall({
            prisma,
            params: { id: implementationParams.eventId },
        }),
        ownershipCheck: async ({ implementationParams, params }) =>
            (await read.internalCall({
                params: { id: implementationParams.eventId },
            })).paragraph.id === params.paragraphId
    })
} as const

/**
 * Deletes the event with all it owns. A linked event lets go of its linking event first, which
 * comes back with those it seated.
 */
async function destroyEvent(prisma: Prisma.TransactionClient, eventId: number) {
    const linkedFrom = await letGoOfLinkingEvent(prisma, eventId)
    const event = await prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: {
            visibilityAdminId: true,
            notificationChannelId: true,
            infoNotificationChannelId: true,
            generalNotificationChannelId: true,
            variants: { select: { quotas: { select: { visibilityId: true } } } },
        },
    })
    const registrations = registrationsOfEvent(eventId)

    // The event lock comes before the registrations', as everywhere registrations move, so this
    // cannot deadlock with a move. The registrations are then locked as createPayment does, so no
    // payment can start between this check and the delete. Linking takes this lock too, so no
    // event is linked to this one from here on, and when one was linked since it let go
    // of its own the delete is refused, since this lock may not come before a linking event's.
    await lockEvent(prisma, eventId)
    if (await prisma.event.count({ where: { linkedEventId: eventId } }) > 0) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Et speedintervju ble koblet til bedriftspresentasjonen i det samme. Prøv igjen.'
        )
    }
    await prisma.$queryRaw`
        SELECT r."id" FROM "EventRegistration" r
        LEFT JOIN "EventQuota" q ON q."id" = r."quotaId"
        LEFT JOIN "EventVariant" v ON v."id" = COALESCE(q."variantId", r."waitingListVariantId")
        WHERE v."eventId" = ${eventId}
        FOR UPDATE OF r
    `
    const liveTransaction = await prisma.ledgerTransaction.findFirst({
        where: {
            eventRegistration: registrations,
            OR: [{ state: 'PENDING' }, validTransactionFilter],
        },
        select: { id: true },
    })
    if (liveTransaction) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Arrangementet har betalte påmeldinger eller betalinger under behandling. '
            + 'Meld av deltakerne først, så de får pengene tilbake.'
        )
    }

    // Registrations go first: deleting the event cascades to its quotas, which refuse
    // to go while they hold any.
    await prisma.eventRegistration.deleteMany({ where: registrations })
    await prisma.event.delete({
        where: {
            id: eventId
        }
    })
    await eventNotificationOperations.internal.destroyChannels.internalCall({ prisma, params: event })
    await adminVisibility.internal.destroy.internalCall({
        prisma,
        params: { visibilityId: event.visibilityAdminId },
    })
    await Promise.all(event.variants.flatMap(variant => variant.quotas.map(
        quota => eventQuotaOperations.visibility.internal.destroy.internalCall({
            prisma,
            params: { visibilityId: quota.visibilityId },
        })
    )))
    return linkedFrom
}

type RawQuota = {
    places: number,
    _count: { registrations: number },
}

type RawVariant<Quota extends RawQuota, VariantRest extends object> = {
    registrationStart: Date,
    registrationEnd: Date,
    takesPayment: boolean,
    quotas: Quota[],
    _count: { waitingListRegistrations: number },
} & VariantRest

/** What the quotas of a variant add up to. */
function withQuotaSummary<Quota extends RawQuota, Rest extends object>(
    { _count, quotas, ...variant }: { quotas: Quota[], _count: { waitingListRegistrations: number } } & Rest
) {
    const summarised = quotas.map(({ _count: quotaCount, ...quota }) => ({
        ...quota,
        numOfRegistrations: quotaCount.registrations,
    }))
    return {
        ...variant,
        quotas: summarised,
        takesRegistration: quotas.some(quota => quota.places > 0),
        places: placesOf(quotas),
        numOfRegistrations: quotas.reduce((sum, quota) => sum + quota._count.registrations, 0),
        numOnWaitingList: _count.waitingListRegistrations,
    }
}

/** What the variants of an event add up to: whether it takes registration or payment, and its sums and spans. */
function withVariantSummary<Quota extends RawQuota, VariantRest extends object, Rest extends object>(
    { variants, ...event }: { variants: RawVariant<Quota, VariantRest>[] } & Rest
) {
    const summarised = variants.map(variant => withQuotaSummary(variant))
    const span = variants.reduce<{ start: number, end: number } | null>((current, variant) => ({
        start: Math.min(current?.start ?? Infinity, variant.registrationStart.getTime()),
        end: Math.max(current?.end ?? -Infinity, variant.registrationEnd.getTime()),
    }), null)

    return {
        ...event,
        variants: summarised,
        takesRegistration: summarised.some(variant => variant.takesRegistration),
        takesPayment: variants.some(variant => variant.takesPayment),
        places: summarised.reduce((sum, variant) => sum + variant.places, 0),
        numOfRegistrations: summarised.reduce((sum, variant) => sum + variant.numOfRegistrations, 0),
        numOnWaitingList: summarised.reduce((sum, variant) => sum + variant.numOnWaitingList, 0),
        registrationStart: span ? new Date(span.start) : null,
        registrationEnd: span ? new Date(span.end) : null,
    }
}

function withTagsAndVariantSummary<Quota extends RawQuota, VariantRest extends object, Rest extends object>(
    { eventTagEvents, ...event }: {
        variants: RawVariant<Quota, VariantRest>[],
        eventTagEvents: { tag: EventTag }[],
    } & Rest
) {
    return {
        ...withVariantSummary(event),
        tags: eventTagEvents.map(eventTagEvent => eventTagEvent.tag),
    }
}

function eventTagSelector(tags: string[] | null) {
    return tags ? {
        some: {
            tag: {
                name: {
                    in: tags
                }
            }
        }
    } : undefined
}

/** The host committee's active members administrate the event, which stays right as the committee changes. */
async function hostCommitteeAdminRequirements(
    prisma: PrismaPossibleTransaction<false>,
    committeeId: number,
) {
    const { groupId } = await prisma.committee.findUniqueOrThrow({
        where: { id: committeeId },
        select: { groupId: true },
    })
    return [{ conditions: [{ groupId, order: null, onlyActive: true, onlyAdmins: false }] }]
}

/**
 * What is missing in the event as it is saved before it can be published. A linked event it requires
 * a seat on that is not among the events seen is checked too, as one hidden, so that they say
 * nothing of it but that it is not ready.
 */
async function publishProblemsOf(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    eventsSeen: Prisma.EventWhereInput = {},
): Promise<string[]> {
    const event = await prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: {
            ...requiredLinkedEventSelection,
            location: true,
            eventStart: true,
            eventEnd: true,
            canBeViewedBy: true,
            ledgerAccount: { select: { id: true } },
            variants: {
                select: {
                    name: true,
                    registrationType: true,
                    slotSchedule: { select: slotScheduleSelection },
                    registrationStart: true,
                    registrationEnd: true,
                    takesPayment: true,
                    price: true,
                    paymentStart: true,
                    paymentEnd: true,
                    quotas: { select: { places: true } },
                },
            },
        },
    })
    const access = await readEventAccess.internalCall({ prisma, params: { id: eventId } })
    const problems = missingOf(eventContract.setPublished.softCheck, eventSetupCheckedOf(event, access.adminVisibility))
    const linkedEventId = requiredLinkedEventIdOf(event)
    if (linkedEventId === null) return problems

    const linkedEvent = await readLinkedEvent(prisma, { id: linkedEventId })
    if (!linkedEvent) return problems
    const hidden = await prisma.event.count({ where: { AND: [{ id: linkedEventId }, eventsSeen] } }) === 0
    return [...problems, ...requiredLinkedEventProblems({ ...linkedEvent, hidden })]
}

/** A host chosen after the draft was created takes over, unless someone already administrates the event. */
async function adoptHostAsAdministrators(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    visibilityId: number,
    committeeId: number,
) {
    const access = await readEventAccess.internalCall({ prisma, params: { id: eventId } })
    if (!hasNoAdministrators(access.adminVisibility)) return
    await adminVisibility.internal.update.internalCall({
        prisma,
        params: { visibilityId },
        data: { requirements: await hostCommitteeAdminRequirements(prisma, committeeId) },
    })
}

/** What those registered to an event are told when it is changed. */
function changeNotice(event: Pick<Event, 'id' | 'kind' | 'name' | 'eventStart' | 'location'>) {
    return {
        title: `Endring i ${event.name}`,
        message: `${event.name} er endret. 🕓 ${displayDate(event.eventStart)}, 📍 ${event.location}. `
            + 'Se arrangementets side for detaljene.',
        url: eventHomeRoutes(event).event(event).href,
    }
}

/**
 * Tells those registered to the event that it is changed, but for the users given, who are told
 * with their slot. An empty list of users would mean no restriction, so no one is told then.
 */
async function notifyOthersOfChange(
    prisma: Prisma.TransactionClient,
    event: Pick<Event, 'id' | 'kind' | 'name' | 'eventStart' | 'location' | 'infoNotificationChannelId'>,
    exceptUserIds: number[],
) {
    const others = await prisma.eventRegistration.findMany({
        where: { ...registrationsOfEvent(event.id), userId: { not: null, notIn: exceptUserIds } },
        select: { userId: true },
        distinct: ['userId'],
    })
    const userIds = others.flatMap(registration => (registration.userId === null ? [] : [registration.userId]))
    if (userIds.length === 0) return
    await eventNotificationOperations.internal.createInfoNotification.internalCall({
        prisma,
        params: { channelId: event.infoNotificationChannelId },
        data: { ...changeNotice(event), audience: { userIds, registeredForEventId: event.id } },
    })
}

/**
 * Refuses a placing of those who held a slot that the places of the quotas did not let stand:
 * `fixVariantPlaces` gave one sent to the waiting list a place again, or gave someone placed
 * another slot, or none, or seated them in another variant, which took them off this one.
 */
async function assertPlacingKept(prisma: Prisma.TransactionClient, changes: SlotChange[]) {
    for (const change of changes.filter(placed => !placed.removed)) {
        const registration = await prisma.eventRegistration.findUnique({
            where: { id: change.registrationId },
            select: { slot: { select: { start: true } } },
        })
        if (!registration) {
            throw new ServiceError(
                'BAD PARAMETERS',
                'Noen som er plassert, fikk plass i en annen variant og står ikke lenger her. Plasser dem på nytt.'
            )
        }
        if (registration.slot?.start.getTime() === change.after?.start.getTime()) continue
        throw new ServiceError('BAD PARAMETERS', change.after
            ? 'Kvotene har ikke plass til alle slik de er plassert. Endre plassene i kvotene, eller plasser dem på nytt.'
            : 'Noen er satt på ventelisten, men har en ledig plass i en tidsluke. Plasser dem der.')
    }
}

/**
 * Refuses a save filled in from the event as it was before someone else saved it. Run it under
 * `lockEvent`, so that two saves from the same state cannot both pass.
 */
async function assertNotSavedSince(prisma: PrismaPossibleTransaction<false>, eventId: number, basedOnUpdatedAt: Date) {
    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId }, select: { updatedAt: true } })
    if (event.updatedAt.getTime() !== basedOnUpdatedAt.getTime()) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Arrangementet er lagret etter at skjemaet ble lastet. Trykk «Forkast» for å få det slik det er lagret nå, '
            + 'og gjør så endringene dine på nytt.'
        )
    }
}

/**
 * Takes the lock of the linked event the save links the event to, or starts to require a seat on, once the event's own
 * is held. It comes before anyone is removed: a refund holds the account paid into, which the linked event may share,
 * and the save would then wait for this lock while a removal there holds it and waits for the account. The linked event
 * a seat was required on before the save is locked by `remove`, before its refund.
 */
async function lockLinkedEventOfSave(
    tx: Prisma.TransactionClient,
    eventId: number,
    { linkedEventId, requiresLinkedEventSeat, removesEveryone }: {
        linkedEventId?: number | null,
        requiresLinkedEventSeat?: boolean,
        removesEveryone: boolean,
    },
) {
    const event = await tx.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { kind: true, ...requiredLinkedEventSelection },
    })
    const linkedId = linkedEventId === undefined ? event.linkedEventId : linkedEventId
    if (linkedId === null) return
    if (linkedId !== event.linkedEventId) {
        // Before the lock, so that it is only ever taken on a linked event by its linking event.
        await assertKindsLink(tx, event.kind, linkedId)
        // Under the linked event's lock, so that the second of two linking it at once is refused here, and
        // `destroy` sees every link to it once it holds that.
        await lockEvent(tx, linkedId)
        await assertNotLinked(tx, linkedId)
    } else if (removesEveryone && requiresLinkedEventSeat && !event.requiresLinkedEventSeat) {
        await lockEvent(tx, linkedId)
    }
}

/** Refuses a link but from an event of a kind that links to another, to an event of that kind. */
async function assertKindsLink(prisma: PrismaPossibleTransaction<false>, kind: EventKind, linkedId: number) {
    const linked = await prisma.event.findUniqueOrThrow({ where: { id: linkedId }, select: { kind: true } })
    if (eventKinds[kind].linksTo !== linked.kind) {
        throw new ServiceError('BAD PARAMETERS', 'Bare et speedintervju kobles til en bedriftspresentasjon.')
    }
}

/** Refuses a link to an event that has one linked to it already. */
async function assertNotLinked(prisma: PrismaPossibleTransaction<false>, linkedId: number) {
    const linked = await prisma.event.findUniqueOrThrow({
        where: { id: linkedId },
        select: { linkedFrom: { select: { id: true } } },
    })
    if (linked.linkedFrom) throw new ServiceError('DUPLICATE', 'Bedriftspresentasjonen har allerede et speedintervju.')
}

/**
 * Clears the link of a linking event to the linked event being deleted, and fixes its places,
 * since those who waited for want of a seat on it may take one now. It takes the linking event's
 * lock, so it runs before the linked event's is taken.
 */
async function letGoOfLinkingEvent(tx: Prisma.TransactionClient, eventId: number) {
    const linkedFrom = await tx.event.findUnique({
        where: { linkedEventId: eventId },
        select: { id: true },
    })
    if (!linkedFrom) return null
    await lockEvent(tx, linkedFrom.id)
    await tx.event.updateMany({
        where: { id: linkedFrom.id, linkedEventId: eventId },
        data: { linkedEventId: null },
    })
    const variants = await tx.eventVariant.findMany({ where: { eventId: linkedFrom.id }, select: { id: true } })
    const promoted: PromotedRegistration[] = []
    for (const variant of variants) promoted.push(...await fixVariantPlaces(tx, variant.id))
    return { id: linkedFrom.id, promoted }
}

async function assertGroupAccount(prisma: PrismaPossibleTransaction<false>, ledgerAccountId: number) {
    const account = await prisma.ledgerAccount.findUniqueOrThrow({
        where: { id: ledgerAccountId },
        select: { type: true },
    })
    if (account.type !== 'GROUP') {
        throw new ServiceError('BAD PARAMETERS', 'Et arrangement kan bare knyttes til en gruppekonto.')
    }
}

async function isCoverImageOfEvent({ params, implementationParams }: {
    params: { cmsImageId: number },
    implementationParams: { eventId: number },
}) {
    const { coverImage } = await read.internalCall({ params: { id: implementationParams.eventId } })
    return coverImage.id === params.cmsImageId
}

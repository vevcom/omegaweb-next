import '@ow-server-only'
import { hasNoAdministrators } from './auth'
import { eventContract, eventInternalContract } from './contract'
import { assertSeenThroughQuotas, linksEvent, readEventAccess, setsCompany } from './access'
import { administeredBy, seenBy, withSeenBy } from './seenBy'
import { requiredLinkedEventProblems } from './setupChecks'
import { eventSetupCheckedOf } from './setupDraft'
import { registrationQueueTransaction } from './registration/constants'
import { lockEvent, registrationsOfEvent } from './registration/queue'
import { fixVariantPlaces, notifyPromoted } from './registration/fixState'
import { lockRequiredLinkedEvent } from './registration/linkedEventSeat'
import { isToldOf, notifySlotChanges } from './registration/notifySlotChanges'
import { eventLinkOmitted } from './constants'
import { registeredForEvent } from './registration/registeredFor'
import {
    withCompanyFields,
    withFieldsButLink,
    withLinkedFields,
    withListFields,
    withQuotaFields,
    withVariantFields,
} from './withShownFields'
import { eventVariantOperations } from './variants/operations'
import { eventQuotaOperations } from './quotas/operations'
import { placesOf } from './quotas/placesOf'
import { eventSlotOperations } from './slots/operations'
import { slotsOfSchedule } from './slots/schedule'
import { withScheduleFields } from './slots/withScheduleFields'
import { eventNotificationOperations } from './notifications/operations'
import { eventKinds } from './kinds'
import { firstVariantSetup } from './firstSetup'
import { eventHomePages } from '@/pageKits/events/homePages'
import { eventHomeLinks, eventLinks } from '@/pageKits/events/links'
import { getLocationMapData } from '@/lib/maps/locationMap'
import { ServiceError } from '@/services/error'
import { missingOf } from '@/services/softCheck'
import { defineOperation, defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { displayDate } from '@/lib/dates/displayDate'
import { reserveId } from '@/lib/reserveId'
import { cmsImageOperations } from '@/cms/images/operations'
import { linkedImageAuthorizerData } from '@/cms/images/implement'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { withLinkedImage } from '@/cms/images/withLinkedImage'
import { withMethodsAndChildren } from '@/services/notifications/channels/subservice/withMethodsAndChildren'
import { implementSearchOperation } from '@/services/search/implement'
import { resolveAccountOwnership } from '@/services/ledger/accounts/resolveOwnership'
import { validTransactionFilter } from '@/services/ledger/transactions/constants'
import { validTransaction } from '@/services/ledger/transactions/validTransaction'
import { implementVisibilityRead, toMatrix } from '@/services/visibility/implement'
import { withRequirements } from '@/services/visibility/withRequirements'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { optionalFilters, or } from '@prisma/orm-postgres/orm-client'
import type { PromotedRegistration } from './registration/fixState'
import type { VariantStatistics } from './statistics'
import type { SlotChange } from './slots/types'
import type { Event, EventKind, EventTag, Prisma } from '@/prisma-generated-pn-types'
import type { EventExpanded, EventViewer, LinkableEvent, LinkedEvent, SeenBy } from './types'
import type { RowOf } from '@/prisma/types'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'
import type { SearchFindArgs } from '@/services/search/implement'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { z } from 'zod'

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
    readVisibility: async ({ prisma, implementationParams }) => {
        const event = await prisma8Of(prisma).orm.public.Event
            .whereUnique({ id: implementationParams.id })
            .select('id')
            .include('visibilityAdmin', visibilityAdmin => visibilityAdmin.with(withRequirements))
            .firstOrThrow()
        return linked('Event', event).visibilityAdmin
    },
})

/** The event, which is not found when kinds are given and it is of none of them, as under pages that do not show it. */
const read = defineOperation(eventContract.read, {
    read: true,
    authorizerData: ({ params, prisma }) => readEventAccess.internalCall({ prisma, params: { id: params.id } }),
    operation: async ({ prisma, params: { id, kinds } }) => {
        const row = await prisma8Of(prisma).orm.public.Event
            .with(withFieldsButLink)
            .where({ id })
            .with(events => kinds !== undefined && events.where(({ kind }) => kind.in(kinds)))
            .include('locationMap')
            .include('coverImage', coverImage => coverImage.with(withLinkedImage))
            .include('paragraph')
            .include('eventTagEvents', eventTagEvents => eventTagEvents.include('tag'))
            .include('hostedByCommittee', committee => committee.select('id', 'name', 'shortName'))
            .include('company', company => company.with(withCompanyFields))
            .include('ledgerAccount', account => account.select('id', 'name'))
            .include('notificationChannel', channel => channel.with(withMethodsAndChildren))
            .include('infoNotificationChannel', channel => channel.with(withMethodsAndChildren))
            .include('generalNotificationChannel', channel => channel.with(withMethodsAndChildren))
            .include('variants', variants => variants
                .with(withVariantFields)
                .include('slotSchedule', schedule => schedule.with(withScheduleFields))
                .include('quotas', quotas => quotas
                    .with(withQuotaFields)
                    .include('visibility', visibility => visibility.with(withRequirements))))
            .firstOrThrow()

        const event = linked('Event', row)
        const expanded = withTagsAndVariantSummary(event)
        return {
            ...expanded,
            notificationChannel: expandedChannel(event.notificationChannel),
            infoNotificationChannel: expandedChannel(event.infoNotificationChannel),
            generalNotificationChannel: expandedChannel(event.generalNotificationChannel),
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
        if (typeof data.linkedEventId === 'number' && data.linkedEventId !== event.linkedEventId) {
            // Before the lock, so that it is only ever taken on a linked event by its linking event.
            await assertKindsLink(prisma, event.kind, data.linkedEventId)
            // Under the linked event's lock, so that the second of two linking it at once is refused here, and
            // `destroy` sees every link to it once it holds that.
            await lockEvent(prisma, data.linkedEventId)
            await assertNotLinked(prisma, data.linkedEventId)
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
            const { EventRegistration, EventVariant } = prisma8Of(prisma).orm.public
            const variants = await EventVariant
                .where({ eventId: params.id })
                .select('id', 'name', 'registrationStart', 'takesPayment')
                .include('quotas', quotas => quotas.select('places'))
                .orderBy(({ order }) => order.asc())
                .all()
            const registrations = await EventRegistration
                .where(registeredForEvent(params.id))
                .select('createdAt', 'state', 'attendedAt', 'manuallyPaid', 'waitingListVariantId')
                .include('quota', quota => quota.select('variantId'))
                .include('ledgerTransactions', transactions => transactions.where(validTransaction).count())
                .orderBy(({ createdAt }) => createdAt.asc())
                .all()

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
                            registration.manuallyPaid || registration.ledgerTransactions > 0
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
        operation: async ({ prisma, params }, viewer): Promise<{
            linkedEvent: LinkedEvent | null,
            linkedFrom: LinkedEvent | null,
            requiresLinkedEventSeat: boolean,
        }> => {
            const { linkedEvent, linkedFrom, requiresLinkedEventSeat } = await prisma8Of(prisma).orm.public.Event
                .whereUnique({ id: params.id })
                .select('requiresLinkedEventSeat')
                .include('linkedEvent', event => event
                    .with(withSeenBy(viewer?.seenBy))
                    .with(withLinkedFields))
                .include('linkedFrom', event => event
                    .with(withSeenBy(viewer?.seenBy))
                    .with(withLinkedFields))
                .firstOrThrow()
            return {
                linkedEvent: linkedEvent && linkedEventOf(linkedEvent),
                linkedFrom: linkedFrom && linkedEventOf(linkedFrom),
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
        operation: async ({ prisma, params }, viewer): Promise<LinkableEvent[]> => {
            const { Event } = prisma8Of(prisma).orm.public
            const { linksTo } = eventKinds[(await Event.whereUnique({ id: params.id }).select('kind').firstOrThrow()).kind]
            if (!linksTo) return []
            return await Event
                .select('id', 'name', 'eventStart', 'published')
                .include('company', company => company.select('name'))
                .where({ kind: linksTo })
                .where(({ eventEnd }) => eventEnd.gte(new Date()))
                .where(({ linkedFrom }) => or(linkedFrom.none(), linkedFrom.some({ id: params.id })))
                .with(events => viewer?.administeredBy && events.where(administeredBy(viewer.administeredBy)))
                .orderBy([({ eventStart }) => eventStart.asc(), ({ id }) => id.asc()])
                .all()
        },
    }),

    readManyCurrent: defineOperation(eventContract.readManyCurrent, {
        read: true,
        operation: async ({ prisma, params }, viewer): Promise<EventExpanded[]> => {
            const events = await listedEvents(prisma, params, viewer?.seenBy)
                .where(({ eventEnd }) => eventEnd.gte(new Date()))
                .orderBy(({ eventStart }) => eventStart.asc())
                .all()
            return events.map(event => withTagsAndVariantSummary(linked('Event', event)))
        }
    }),
    readManyArchivedPage: defineOperation(eventContract.readManyArchivedPage, {
        read: true,
        operation: async (
            { prisma, params: { paging: { page: { cursor, pageSize }, details } } }, viewer
        ): Promise<EventExpanded[]> => {
            const events = await listedEvents(prisma, details, viewer?.seenBy)
                .where(({ eventEnd }) => eventEnd.lt(new Date()))
                .orderBy([({ eventStart }) => eventStart.desc(), ({ id }) => id.desc()])
                .with(archived => cursor && archived.cursor(cursor))
                .limit(pageSize)
                .all()
            return events.map(event => withTagsAndVariantSummary(linked('Event', event)))
        }
    }),

    /**
     * The search for the event pages of a site, of which it may have several: the events of the kinds
     * they show, each linked to on the pages among them that show its kind. Past and coming events are
     * searched, the most recent first, and only those the session may see, by the authorizer of the lists above.
     */
    search: implementSearchOperation(eventContract.search, {
        find: async ({
            prisma, query, take, prismaWhereFilter: viewer, config
        }: SearchFindArgs<SeenBy, EventPagesConfig[]>) => {
            const events = await prisma8Of(prisma).orm.public.Event
                .with(withSeenBy(viewer?.seenBy))
                .select('id', 'kind', 'name', 'eventStart')
                .include('company', company => company.select('name'))
                .include('coverImage', coverImage => coverImage.with(withLinkedImage).select('id'))
                .where(({ kind }) => kind.in(config.flatMap(pages => pages.kindsToShow)))
                .where(({ name, company }) => or(
                    name.ilike(`%${query}%`),
                    company.some(companyOfEvent => companyOfEvent.name.ilike(`%${query}%`)),
                ))
                .orderBy(({ eventStart }) => eventStart.desc())
                .with(found => take !== undefined && found.limit(take))
                .all()
            return events.map(event => linked('Event', event))
        },
        toSearchResult: (event, config) => ({
            key: `event-${event.id}`,
            href: eventLinks(
                config.find(pages => pages.kindsToShow.includes(event.kind)) ?? eventHomePages[event.kind]
            ).event(event),
            label: event.name,
            sublabel: [
                new Set(config.flatMap(pages => pages.kindsToShow)).size > 1 ? eventKinds[event.kind].name : null,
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

    updateCmsCoverImage: cmsImageOperations.update.implement(eventContract.updateCmsCoverImage, {
        authorizerData: async args => ({
            ...await readEventAccess.internalCall({
                prisma: args.prisma,
                params: { id: args.implementationParams.eventId },
            }),
            ...await linkedImageAuthorizerData(args),
        }),
        ownershipCheck: async ({ implementationParams, params }) =>
            (await read.internalCall({
                params: { id: implementationParams.eventId },
            })).coverImage.id === params.cmsImageId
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
        operation: async ({ prisma, params, data }, viewer) => {
            // Taken before the check, so that a save under way is through and what it saved is what is checked. A draft
            // is made under it too, since a linking event requiring a seat on the event checks it under this lock.
            await lockEvent(prisma, params.id)
            if (data.published) {
                await lockRequiredLinkedEvent(prisma, params.id)
                await assertSeenThroughQuotas(prisma, params.id, { published: true })
                const problems = await publishProblemsOf(prisma, params.id, viewer?.seenBy)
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
                        url: eventHomeLinks(event).event(event),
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
        operation: ({ prisma, params }, viewer) => publishProblemsOf(prisma, params.id, viewer?.seenBy),
    }),

    destroy: defineOperation(eventContract.destroy, {
        read: false,
        authorizerData: ({ params, prisma }) => readEventAccess.internalCall({ prisma, params: { id: params.id } }),
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => {
            const linkedFrom = await prisma.$transaction(tx => destroyEvent(tx, params.id))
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

/** The events a list is narrowed to, and of them those the viewer sees. */
function listedEvents(
    prisma: PrismaPossibleTransaction<false>,
    { name, tags, kinds, companyId }: z.infer<typeof eventContract.readManyCurrent.params>,
    viewer: EventViewer | null | undefined,
) {
    return prisma8Of(prisma).orm.public.Event
        .with(withSeenBy(viewer))
        .with(withListFields)
        .where(({ kind }) => kind.in(kinds))
        .with(optionalFilters({ companyId }))
        .with(events => name !== undefined && events.where(event => event.name.ilike(`%${name}%`)))
        .with(events => tags && events.where(({ eventTagEvents }) => (
            eventTagEvents.some(({ tag }) => tag.some(tagOfEvent => tagOfEvent.name.in(tags)))
        )))
}

function linkedEventOf({ variants, ...event }: RowOf<typeof withLinkedFields>): LinkedEvent {
    return { ...event, takesRegistration: variants.some(variant => variant.quotas.some(quota => quota.places > 0)) }
}

function expandedChannel(
    { children, ...channel }: Omit<ExpandedNotificationChannel, '_count'> & { children: number },
): ExpandedNotificationChannel {
    return { ...channel, _count: { children } }
}

type RawQuota = {
    places: number,
    registrations: number,
}

type RawVariant<Quota extends RawQuota, VariantRest extends object> = {
    registrationStart: Date,
    registrationEnd: Date,
    takesPayment: boolean,
    quotas: Quota[],
    waitingListRegistrations: number,
} & VariantRest

/** What the quotas of a variant add up to. */
function withQuotaSummary<Quota extends RawQuota, Rest extends object>(
    { waitingListRegistrations, quotas, ...variant }: { quotas: Quota[], waitingListRegistrations: number } & Rest
) {
    const summarised = quotas.map(({ registrations, ...quota }) => ({
        ...quota,
        numOfRegistrations: registrations,
    }))
    return {
        ...variant,
        quotas: summarised,
        takesRegistration: quotas.some(quota => quota.places > 0),
        places: placesOf(quotas),
        numOfRegistrations: quotas.reduce((sum, quota) => sum + quota.registrations, 0),
        numOnWaitingList: waitingListRegistrations,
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
 * a seat on that the viewer does not see is checked too, as one hidden, so that they say nothing of
 * it but that it is not ready.
 */
async function publishProblemsOf(
    prisma: PrismaPossibleTransaction<false>,
    eventId: number,
    viewer: EventViewer | null | undefined,
): Promise<string[]> {
    const { Event } = prisma8Of(prisma).orm.public
    const row = await Event
        .whereUnique({ id: eventId })
        .select('requiresLinkedEventSeat', 'location', 'eventStart', 'eventEnd', 'canBeViewedBy')
        .include('visibilityAdmin', visibilityAdmin => visibilityAdmin.with(withRequirements))
        .include('ledgerAccount', account => account.select('id'))
        .include('linkedEvent', linkedEvent => linkedEvent.with(withLinkedFields))
        .include('variants', variants => variants
            .select(
                'name',
                'registrationType',
                'registrationStart',
                'registrationEnd',
                'takesPayment',
                'price',
                'paymentStart',
                'paymentEnd',
            )
            .include('slotSchedule', schedule => schedule.with(withScheduleFields))
            .include('quotas', quotas => quotas.select('places')))
        .firstOrThrow()
    const { visibilityAdmin, linkedEvent, requiresLinkedEventSeat, ...event } = linked('Event', row)
    const problems = missingOf(eventContract.setPublished.softCheck, eventSetupCheckedOf(event, toMatrix(visibilityAdmin)))
    if (!requiresLinkedEventSeat || !linkedEvent) return problems

    const hidden = !!viewer
        && !await Event.whereUnique({ id: linkedEvent.id }).select('id').where(seenBy(viewer)).first()
    return [...problems, ...requiredLinkedEventProblems({ ...linkedEventOf(linkedEvent), hidden })]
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
        url: eventHomeLinks(event).event(event),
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

/** Refuses a link but from an event of a kind that links to another, to an event of that kind. */
async function assertKindsLink(prisma: PrismaPossibleTransaction<false>, kind: EventKind, linkedId: number) {
    const eventLinked = await prisma.event.findUniqueOrThrow({ where: { id: linkedId }, select: { kind: true } })
    if (eventKinds[kind].linksTo !== eventLinked.kind) {
        throw new ServiceError('BAD PARAMETERS', 'Bare et speedintervju kobles til en bedriftspresentasjon.')
    }
}

/** Refuses a link to an event that has one linked to it already. */
async function assertNotLinked(prisma: PrismaPossibleTransaction<false>, linkedId: number) {
    const eventLinked = await prisma.event.findUniqueOrThrow({
        where: { id: linkedId },
        select: { linkedFrom: { select: { id: true } } },
    })
    if (eventLinked.linkedFrom) throw new ServiceError('DUPLICATE', 'Bedriftspresentasjonen har allerede et speedintervju.')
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

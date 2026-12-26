import {
    administeredEvents,
    canSeeEvent,
    eventAdminLevel,
    mayLinkEvent,
    mayPutCompany,
    visibleEvents,
    withEventsSeen,
} from './auth'
import {
    bindingRegistrationMessage,
    bindingRegistrationRefiner,
    eventCreateFields,
    eventDataFieldSchemas,
    eventFields,
    eventInternalDataFieldSchemas,
    eventParamsFieldSchemas,
    eventSetupFields,
    waitingListMessage,
    waitingListRefiner,
} from './schemas'
import { eventSetupChecks } from './setupChecks'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { Require } from '@/auth/authorizer/Require'
import { ledgerAccountAccess } from '@/services/ledger/accounts/ownership'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { cmsImageContract } from '@/services/cms/images/contract'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { visibilityContract } from '@/services/visibility/contract'
import { categorySearchContract } from '@/services/search/contract'
import { defineContract, defineSubContract } from '@/services/serviceContract'

export const eventContract = defineContract('events', {
    // A new event has no visibility yet to check. EVENT_CREATE is the only gate here, besides the one
    // for a company. The creator sets the event's admin visibility, which then governs every operation
    // below. The creator written down, as `callerId`, is the session's user, or none for a session without one.
    create: {
        params: eventParamsFieldSchemas.pick({ createdById: true }),
        data: eventDataFieldSchemas.pick(eventCreateFields)
            .partial({
                location: true,
                eventStart: true,
                eventEnd: true,
                canBeViewedBy: true,
                tagIds: true,
                waitingList: true,
                bindingRegistration: true,
                requiresPhoneNumber: true,
                takesRegistration: true,
                visibilityAdminRequirements: true,
            })
            .refine(waitingListRefiner, waitingListMessage)
            .refine(bindingRegistrationRefiner, bindingRegistrationMessage),
        authorizer: Require.allOf(
            Require.permission('EVENT_ADMIN').or().permission('EVENT_CREATE'),
            Require.callerIdOrNone(),
            mayPutCompany,
        ),
    },
    read: {
        params: eventParamsFieldSchemas.pick({ id: true, kinds: true }).partial({ kinds: true }),
        authorizer: canSeeEvent,
    },
    readLinked: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        authorizer: withEventsSeen.allOf(canSeeEvent),
    },
    // Lists the events the session administrates, which are those it may link to.
    readLinkable: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        authorizer: administeredEvents,
    },
    readStatistics: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        authorizer: eventAdminLevel,
    },
    readManyCurrent: {
        params: eventParamsFieldSchemas.pick({ tags: true, kinds: true, name: true, companyId: true }),
        authorizer: visibleEvents,
    },
    saveSetup: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        data: eventDataFieldSchemas.pick(eventSetupFields).partial(),
        authorizer: Require.allOf(eventAdminLevel, mayPutCompany, mayLinkEvent),
    },
    setPublished: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        data: eventDataFieldSchemas.pick({ published: true }),
        authorizer: withEventsSeen.allOf(eventAdminLevel),
        softCheck: eventSetupChecks,
    },
    readPublishProblems: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        authorizer: withEventsSeen.allOf(eventAdminLevel),
    },
    // An event's registrations are paid into the account it is linked to, so linking takes access
    // to that account on top of administering the event. Needs `{ accounts }` as well.
    connectToLedgerAccount: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        data: eventDataFieldSchemas.pick({ ledgerAccountId: true }),
        authorizer: Require.allOf(eventAdminLevel, ledgerAccountAccess('LEDGER_ADMIN')),
    },
    updateName: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        data: eventDataFieldSchemas.pick({ name: true }),
        authorizer: eventAdminLevel,
    },
    updateCmsCoverImage: cmsImageContract.update.implement({
        implementationParams: eventParamsFieldSchemas.pick({ eventId: true }),
        authorizer: cmsImageAuth.updateAuthorizer(eventAdminLevel),
    }),
    updateParagraphContent: cmsParagraphContract.updateContent.implement({
        implementationParams: eventParamsFieldSchemas.pick({ eventId: true }),
        authorizer: eventAdminLevel,
    }),
    eventNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
    adminVisibility: visibilityContract.readMatrix.implement({
        implementationParams: eventParamsFieldSchemas.pick({ id: true }),
        authorizer: canSeeEvent,
    }),
    readManyArchivedPage: {
        params: readPageInputSchemaObject(
            eventParamsFieldSchemas.pick({ eventStart: true, id: true }),
            eventParamsFieldSchemas.pick({ name: true, tags: true, kinds: true, companyId: true }),
        ),
        authorizer: visibleEvents,
    },
    search: categorySearchContract.search.implement({ authorizer: visibleEvents }),
    destroy: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        authorizer: eventAdminLevel,
    },
})

export const eventInternalContract = defineSubContract('eventsInternal', {
    readAccess: { params: eventParamsFieldSchemas.pick({ id: true }) },
    updateFields: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        data: eventInternalDataFieldSchemas.pick({
            ...eventFields,
            linkedEventId: true,
            requiresLinkedEventSeat: true,
            notifyAboutChange: true,
        }).partial(),
    },
})

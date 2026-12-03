import { canSeeEvent, eventAdminLevel, visibleEvents } from './auth'
import { eventParamsFieldSchemas, eventSetupDataFieldSchemas, eventSetupFields } from './schemas'
import { eventSetupChecks } from './setupChecks'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { Require } from '@/auth/authorizer/Require'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { cmsImageContract } from '@/services/cms/images/contract'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { visibilityContract } from '@/services/visibility/contract'
import { categorySearchContract } from '@/services/search/contract'
import { defineContract } from '@/services/serviceContract'

/**
 * The operations of events in the contract form. The others are still written in the form beside
 * it, in `operations.ts` with their rules in `auth.ts`.
 */
export const eventContract = defineContract('events', {
    read: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        authorizer: canSeeEvent,
    },
    readStatistics: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        authorizer: eventAdminLevel,
    },
    readManyCurrent: {
        params: eventParamsFieldSchemas.pick({ tags: true, name: true }),
        authorizer: visibleEvents,
    },
    saveSetup: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        data: eventSetupDataFieldSchemas.pick(eventSetupFields).partial(),
        authorizer: eventAdminLevel,
    },
    setPublished: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        data: eventSetupDataFieldSchemas.pick({ published: true }),
        authorizer: eventAdminLevel,
        softCheck: eventSetupChecks,
    },
    updateName: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        data: eventSetupDataFieldSchemas.pick({ name: true }),
        authorizer: eventAdminLevel,
    },
    updateCmsCoverImage: cmsImageContract.update.implement({
        implementationParams: eventParamsFieldSchemas.pick({ eventId: true }),
        authorizer: cmsImageAuth.updateRule(eventAdminLevel),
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
            eventParamsFieldSchemas.pick({ id: true }),
            eventParamsFieldSchemas.pick({ name: true, tags: true }),
        ),
        authorizer: visibleEvents,
    },
    search: categorySearchContract.search.implement({ authorizer: visibleEvents }),
    destroy: {
        params: eventParamsFieldSchemas.pick({ id: true }),
        authorizer: eventAdminLevel,
    },
})

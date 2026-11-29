import { eventAdminLevel } from './auth'
import { eventParamsFieldSchemas, eventSetupDataFieldSchemas, eventSetupFields } from './schemas'
import { eventSetupChecks } from './setupChecks'
import { defineContract } from '@/services/serviceContract'

/**
 * The operations of events in the contract form. The others are still written in the form beside
 * it, in `operations.ts` with their rules in `auth.ts`.
 */
export const eventContract = defineContract('events', {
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
})

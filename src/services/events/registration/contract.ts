import { userIdOrEventAdmin } from './auth'
import {
    eventRegistrationDataFieldSchemas,
    eventRegistrationPageParamsSchema,
    eventRegistrationParamsFieldSchemas,
} from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { canSeeEvent, eventAdminLevel } from '@/services/events/auth'
import { defineContract } from '@/services/serviceContract'

const registrationId = eventRegistrationParamsFieldSchemas.pick({ registrationId: true })

export const eventRegistrationContract = defineContract('eventRegistrations', {
    readDotPunishmentOfUser: {
        params: eventRegistrationParamsFieldSchemas.pick({ userId: true }),
        authorizer: userIdOrEventAdmin,
    },
    readUpcomingOfUser: {
        params: eventRegistrationParamsFieldSchemas.pick({ userId: true, specialTag: true }),
        authorizer: userIdOrEventAdmin,
    },
    // Who is registered is shown to those who may see the event and are logged in.
    readPage: {
        params: eventRegistrationPageParamsSchema,
        authorizer: Require.allOf(Require.user(), canSeeEvent),
    },
    readPageDetailed: {
        params: eventRegistrationPageParamsSchema,
        authorizer: eventAdminLevel,
    },
    move: {
        params: eventRegistrationParamsFieldSchemas.pick({ registrationId: true, direction: true }),
        authorizer: eventAdminLevel,
    },
    moveToQuota: {
        params: registrationId,
        data: eventRegistrationDataFieldSchemas.pick({ quotaId: true }),
        authorizer: eventAdminLevel,
    },
    setManuallyPaid: {
        params: registrationId,
        data: eventRegistrationDataFieldSchemas.pick({ manuallyPaid: true }),
        authorizer: eventAdminLevel,
    },
})

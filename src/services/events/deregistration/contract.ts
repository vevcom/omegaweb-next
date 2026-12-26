import { eventDeregistrationDataFieldSchemas, eventDeregistrationParamsFieldSchemas } from './schemas'
import { eventAdminLevel } from '@/services/events/auth'
import { eventAdminAsUser, ownRegistration } from '@/services/events/registration/auth'
import { defineContract } from '@/services/serviceContract'

const decision = {
    params: eventDeregistrationParamsFieldSchemas.pick({ requestId: true, decidedById: true }),
    authorizer: eventAdminAsUser,
}

export const eventDeregistrationContract = defineContract('eventDeregistrations', {
    request: {
        params: eventDeregistrationParamsFieldSchemas.pick({ registrationId: true, toldDots: true }),
        data: eventDeregistrationDataFieldSchemas.pick({ reason: true }),
        authorizer: ownRegistration('Bare arrangørene kan melde av en gjest.'),
    },
    readOpenOfEvent: {
        params: eventDeregistrationParamsFieldSchemas.pick({ eventId: true }),
        authorizer: eventAdminLevel,
    },
    approve: { ...decision, data: eventDeregistrationDataFieldSchemas.pick({ dots: true }) },
    deny: decision,
})

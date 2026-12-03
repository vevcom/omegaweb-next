import { eventSeatingDataFieldSchemas, eventSeatingParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { canSeeEvent, eventAdminLevel } from '@/services/events/auth'
import { defineContract } from '@/services/serviceContract'

// Who is registered is already shown to the same people. See eventRegistrationAuth.readPage.
const guestOfEvent = Require.allOf(Require.userId(), canSeeEvent)

const eventId = eventSeatingParamsFieldSchemas.pick({ id: true })
const guest = eventSeatingParamsFieldSchemas.pick({ id: true, userId: true })

export const eventSeatingContract = defineContract('eventSeating', {
    readBoard: {
        params: eventId,
        authorizer: eventAdminLevel,
    },
    readOwn: {
        params: guest,
        authorizer: guestOfEvent,
    },
    updateWishes: {
        params: guest,
        data: eventSeatingDataFieldSchemas.pick({ wishes: true }),
        authorizer: guestOfEvent,
    },
    openWishes: {
        params: eventId,
        data: eventSeatingDataFieldSchemas.pick({ wishesEnd: true }),
        authorizer: eventAdminLevel,
    },
    savePlan: {
        params: eventId,
        data: eventSeatingDataFieldSchemas.pick({ seats: true, placements: true, version: true }),
        authorizer: eventAdminLevel,
    },
    setPublished: {
        params: eventId,
        data: eventSeatingDataFieldSchemas.pick({ published: true }),
        authorizer: eventAdminLevel,
    },
})

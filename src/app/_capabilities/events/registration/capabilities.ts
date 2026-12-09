import { eventRegistrationContract } from '@/services/events/registration/contract'
import {
    moveEventRegistrationAction,
    moveEventRegistrationToQuotaAction,
    readDetailedEventRegistrationsPageAction,
    readEventRegistrationsPageAction,
    setEventRegistrationManuallyPaidAction,
} from '@/services/events/registration/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const eventRegistrationCapabilities = defineCapabilities(eventRegistrationContract, {
    readPage: readEventRegistrationsPageAction,
    readPageDetailed: readDetailedEventRegistrationsPageAction,
    move: moveEventRegistrationAction,
    moveToQuota: moveEventRegistrationToQuotaAction,
    setManuallyPaid: setEventRegistrationManuallyPaidAction,
})

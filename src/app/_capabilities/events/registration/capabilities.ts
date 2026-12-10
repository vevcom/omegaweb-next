import { eventRegistrationContract } from '@/services/events/registration/contract'
import {
    createEventRegistrationAction,
    createEventRegistrationAsAdminAction,
    createGuestEventRegistrationAction,
    destroyEventRegistrationAction,
    destroyEventRegistrationAsAdminAction,
    moveEventRegistrationAction,
    moveEventRegistrationToQuotaAction,
    readDetailedEventRegistrationsPageAction,
    readEventRegistrationsPageAction,
    setEventRegistrationManuallyPaidAction,
    updateEventRegistrationNotesAction,
} from '@/services/events/registration/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const eventRegistrationCapabilities = defineCapabilities(eventRegistrationContract, {
    create: createEventRegistrationAction,
    createAsAdmin: createEventRegistrationAsAdminAction,
    createGuest: createGuestEventRegistrationAction,
    readPage: readEventRegistrationsPageAction,
    readPageDetailed: readDetailedEventRegistrationsPageAction,
    updateNotes: updateEventRegistrationNotesAction,
    destroy: destroyEventRegistrationAction,
    destroyAsAdmin: destroyEventRegistrationAsAdminAction,
    move: moveEventRegistrationAction,
    moveToQuota: moveEventRegistrationToQuotaAction,
    setManuallyPaid: setEventRegistrationManuallyPaidAction,
})

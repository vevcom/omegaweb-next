import { eventRegistrationContract } from '@/services/events/registration/contract'
import {
    createEventDotAction,
    createEventDotsForNonattendingUsersAction,
    createEventRegistrationAction,
    createEventRegistrationAsAdminAction,
    createEventRegistrationPaymentAction,
    createGuestEventRegistrationAction,
    destroyEventRegistrationAction,
    destroyEventRegistrationAsAdminAction,
    moveEventRegistrationAction,
    moveEventRegistrationToQuotaAction,
    readDetailedEventRegistrationsPageAction,
    readEventRegistrationsPageAction,
    registerEventAttendanceAction,
    setEventAttendanceAction,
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
    registerAttendance: registerEventAttendanceAction,
    setAttendance: setEventAttendanceAction,
    createDot: createEventDotAction,
    createDotsForNonattendingUsers: createEventDotsForNonattendingUsersAction,
    createPayment: createEventRegistrationPaymentAction,
})

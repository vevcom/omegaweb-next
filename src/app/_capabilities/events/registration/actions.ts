'use server'
import { makeAction } from '@/lib/capabilities/makeAction'
import { eventRegistrationOperations } from '@/services/events/registration/operations'

export const createEventRegistrationAction = makeAction(eventRegistrationOperations.create)
export const createEventRegistrationAsAdminAction = makeAction(eventRegistrationOperations.createAsAdmin)
export const createGuestEventRegistrationAction = makeAction(eventRegistrationOperations.createGuest)

export const readEventRegistrationsPageAction = makeAction(eventRegistrationOperations.readPage)
export const readDetailedEventRegistrationsPageAction = makeAction(eventRegistrationOperations.readPageDetailed)

export const updateEventRegistrationNotesAction = makeAction(eventRegistrationOperations.updateNotes)

export const registerEventAttendanceAction = makeAction(eventRegistrationOperations.registerAttendance)
export const setEventAttendanceAction = makeAction(eventRegistrationOperations.setAttendance)
export const setEventAttendanceFinishedAction = makeAction(eventRegistrationOperations.setAttendanceFinished)
export const destroyEventRegistrationAction = makeAction(eventRegistrationOperations.destroy)
export const destroyEventRegistrationAsAdminAction = makeAction(eventRegistrationOperations.destroyAsAdmin)
export const moveEventRegistrationAction = makeAction(eventRegistrationOperations.move)
export const moveEventRegistrationToQuotaAction = makeAction(eventRegistrationOperations.moveToQuota)
export const moveEventRegistrationToSlotAction = makeAction(eventRegistrationOperations.moveToSlot)
export const moveEventRegistrationToSlotAsAdminAction = makeAction(eventRegistrationOperations.moveToSlotAsAdmin)
export const setEventRegistrationManuallyPaidAction = makeAction(eventRegistrationOperations.setManuallyPaid)
export const createEventRegistrationPaymentAction = makeAction(eventRegistrationOperations.createPayment)

export const createEventDotAction = makeAction(eventRegistrationOperations.createDot)
export const createEventDotsForNonattendingUsersAction = makeAction(
    eventRegistrationOperations.createDotsForNonattendingUsers
)

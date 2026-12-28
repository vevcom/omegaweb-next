import { canRegister, userIdOrEventAdmin } from './auth'
import {
    eventRegistrationDataFieldSchemas,
    eventRegistrationPageParamsSchema,
    eventRegistrationParamsFieldSchemas,
} from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { asOneCheck } from '@/services/cms/images/auth'
import { dotDataFieldSchemas, dotParamsFieldSchemas } from '@/services/dots/schemas'
import { canSeeEvent, eventAdminLevel, withEventsSeen } from '@/services/events/auth'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import type { EventAccess } from '@/services/events/types'

const registrationId = eventRegistrationParamsFieldSchemas.pick({ registrationId: true })
const eventId = eventRegistrationParamsFieldSchemas.pick({ eventId: true })
const ofUser = eventRegistrationParamsFieldSchemas.pick({ userId: true })
const variantId = eventRegistrationParamsFieldSchemas.pick({ variantId: true })
// Left out, the variant is the event's only one. Left out or null, the quota is the first with a place, and the
// registration waits for a slot.
const userAndEvent = eventRegistrationParamsFieldSchemas.pick({ userId: true, eventId: true }).extend({
    variantId: eventRegistrationParamsFieldSchemas.shape.variantId.optional(),
})
const placement = {
    variantId: eventRegistrationDataFieldSchemas.shape.variantId.optional(),
    quotaId: eventRegistrationDataFieldSchemas.shape.quotaId.nullable().optional(),
    slotId: eventRegistrationDataFieldSchemas.shape.slotId.nullable().optional(),
}

const asAdmin = eventRegistrationParamsFieldSchemas.pick({ asAdmin: true })
const dotsAtEvent = eventId.extend({ accuserId: dotParamsFieldSchemas.shape.accuserId })

const registerSelf = Require.allOf(canRegister, Require.userId())
const eventAdminAsUser = Require.allOf(eventAdminLevel, Require.userId())

/**
 * Acting on your own registration. A guest registration has no user behind it, so it is no one's
 * own, and is refused with what the entry says of a guest.
 */
const ownRegistration = (guestRefusal: string) => Require.custom<{ registrantId: number | null }>(
    ({ session, registrantId }) => {
        if (registrantId === null) return { success: false, errorMessage: guestRefusal }
        const own = Require.userId().data({ userId: registrantId }).auth(session)
        return own.authorized ? { success: true } : { success: false, errorMessage: own.getErrorMessage }
    }
)

const ownOrEventAdmin = Require.custom<{ registrantId: number | null }>(({ session, registrantId }) => {
    if (registrantId === null) return { success: false }
    const own = userIdOrEventAdmin.data({ userId: registrantId }).auth(session)
    return own.authorized ? { success: true } : { success: false, errorMessage: own.getErrorMessage }
})

/**
 * Acting on the registration of a given user: their own, or anyone's for those who administrate the
 * event. A registration with no user behind it is a guest, and only an administrator owns those.
 */
const registrationOfUser = Require.anyOf(ownOrEventAdmin, eventAdminLevel)

export const eventRegistrationContract = defineContract('eventRegistrations', {
    /**
     * Registering yourself takes a quota of the variant, whose visibilities are `variantQuotaVisibilities`.
     * The event's authorizer is one check before it, so one who passes that and no quota of the variant is
     * told only of the quotas. Registering as an administrator - anyone, into any quota, outside the
     * registration period, past their dots - takes its admin level.
     */
    create: {
        params: userAndEvent.extend({ slotId: eventRegistrationParamsFieldSchemas.shape.slotId.optional() }),
        authorizer: withEventsSeen.allOf(
            Require.custom<EventAccess & { userId: number }>(({ session, ...data }) => (
                asOneCheck(registerSelf.data(data))({ session })
            )),
            Require.anyVisibility({
                key: 'variantQuotaVisibilities',
                errorMessage: 'Ingen av kvotene på arrangementet er åpne for deg.',
            }),
        ),
    },
    createAsAdmin: {
        params: eventId,
        data: eventRegistrationDataFieldSchemas.pick({ userId: true }).extend(placement),
        authorizer: eventAdminLevel,
    },
    createGuest: {
        params: eventId,
        data: eventRegistrationDataFieldSchemas.pick({ name: true, note: true }).extend(placement),
        authorizer: eventAdminLevel,
    },
    readDotPunishmentOfUser: {
        params: eventRegistrationParamsFieldSchemas.pick({ userId: true }),
        authorizer: userIdOrEventAdmin,
    },
    readUpcomingOfUser: {
        params: eventRegistrationParamsFieldSchemas.pick({ userId: true, kinds: true }),
        authorizer: userIdOrEventAdmin,
    },
    readOfUser: {
        params: userAndEvent,
        authorizer: registrationOfUser,
    },
    // Your own, to be told on the event's page why you may not register before you try.
    readSeatRefusal: {
        params: eventRegistrationParamsFieldSchemas.pick({ userId: true, eventId: true }),
        authorizer: withEventsSeen.allOf(canSeeEvent, Require.userId()),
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
    updateNotes: {
        params: registrationId,
        data: eventRegistrationDataFieldSchemas.pick({ note: true }),
        authorizer: registrationOfUser,
    },
    /**
     * Unregistering yourself, within the registration period of your quota and never from a binding
     * registration. Unregistering as an administrator takes the admin level of the event, and
     * removes anyone at any time.
     */
    destroy: {
        params: registrationId,
        authorizer: ownRegistration('Bare arrangørene kan melde av en gjest.'),
    },
    destroyAsAdmin: {
        params: registrationId,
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
    moveToSlot: {
        params: registrationId,
        data: eventRegistrationDataFieldSchemas.pick({ slotId: true }),
        authorizer: ownRegistration('Tidsluken til en gjest byttes av arrangørene.'),
    },
    moveToSlotAsAdmin: {
        params: registrationId,
        data: eventRegistrationDataFieldSchemas.pick({ slotId: true }),
        authorizer: eventAdminLevel,
    },
    setManuallyPaid: {
        params: registrationId,
        data: eventRegistrationDataFieldSchemas.pick({ manuallyPaid: true }),
        authorizer: eventAdminLevel,
    },
    // Never the registrant's own: marking yourself as shown up would dodge the dots for not showing up.
    registerAttendance: {
        params: eventRegistrationParamsFieldSchemas.pick({ userId: true, eventId: true, registeredById: true }),
        authorizer: eventAdminAsUser,
    },
    setAttendance: {
        params: eventRegistrationParamsFieldSchemas.pick({ registrationId: true, registeredById: true }),
        data: eventRegistrationDataFieldSchemas.pick({ attended: true }),
        authorizer: eventAdminAsUser,
    },
    readAttendanceCounts: {
        params: eventId,
        authorizer: eventAdminLevel,
    },
    readSlotAttendance: {
        params: variantId,
        authorizer: eventAdminLevel,
    },
    setAttendanceFinished: {
        params: variantId,
        data: eventRegistrationDataFieldSchemas.pick({ finished: true }),
        authorizer: eventAdminLevel,
    },
    readNotAttended: {
        params: eventId,
        authorizer: eventAdminLevel,
    },
    createDot: {
        params: dotsAtEvent.extend({ userId: eventRegistrationParamsFieldSchemas.shape.userId.int() }),
        data: dotDataFieldSchemas.pick({ value: true, reason: true }),
        authorizer: eventAdminAsUser,
    },
    createDotsForNonattendingUsers: {
        params: dotsAtEvent,
        data: eventRegistrationDataFieldSchemas.pick({ value: true, reason: true, userIds: true }),
        authorizer: eventAdminAsUser,
    },
    // Domain access only: may this session pay for *this* registration - the registrant
    // themselves, or a genuine event admin. Deliberately not eventRegistrationContract.create
    // (its canRegister branch is gated on event visibility, not userId - fine for
    // "register yourself or someone else", wrong for "spend someone else's ledger balance").
    // Provider/account-ownership authorizer rules are not this operation's business - paymentOperations.create,
    // createManual and ledgerTransactionOperations.create already own those.
    // The one paying, as `callerId`, is the session's user, or none without one.
    createPayment: {
        params: eventRegistrationParamsFieldSchemas.pick({
            userId: true,
            paidById: true,
            eventId: true,
            amountFromBalance: true,
        }).extend({ variantId: eventRegistrationParamsFieldSchemas.shape.variantId.optional() }),
        data: eventRegistrationDataFieldSchemas.pick({ provider: true, manualFees: true, description: true }),
        authorizer: Require.allOf(userIdOrEventAdmin, Require.callerIdOrNone()),
    },
})

/**
 * What the registrations' own operations call, with `internalCall`. An administrator registers,
 * unregisters and moves to another slot `asAdmin`, past the period and the dots a user is held to.
 */
export const eventRegistrationInternalContract = defineSubContract('eventRegistrationsInternal', {
    register: {
        params: userAndEvent.extend({
            quotaId: eventRegistrationParamsFieldSchemas.shape.quotaId.nullish(),
            slotId: eventRegistrationParamsFieldSchemas.shape.slotId.nullish(),
            seenLinkedEventId: eventRegistrationParamsFieldSchemas.shape.seenLinkedEventId,
        }).merge(asAdmin),
    },
    unregister: { params: registrationId.merge(asAdmin) },
    remove: { params: registrationId },
    moveToSlot: {
        params: registrationId.merge(asAdmin),
        data: eventRegistrationDataFieldSchemas.pick({ slotId: true }),
    },
    // What the slots call when those of a variant are made again.
    removeAllOfVariant: { params: variantId },
    releaseSlots: { params: variantId, data: eventRegistrationDataFieldSchemas.pick({ toWaitingList: true }) },
    takeSlots: { params: variantId, data: eventRegistrationDataFieldSchemas.pick({ placements: true }) },
    readComingEventsOfUser: { params: ofUser },
    forgetUser: { params: ofUser },
})

import { eventAdminLevel, isPublished } from '@/services/events/auth'
import { Require } from '@/auth/authorizer/Require'

/**
 * Registering takes passing the visibility of one of the event's quotas once it is published, or
 * administrating the event, which also registers for a draft. Needs `EventAccess` via `.data()`.
 */
export const canRegister = Require.anyOf(
    eventAdminLevel,
    isPublished(true).anyVisibility({ key: 'quotaVisibilities' }),
)

/**
 * Registering yourself, asked of a session without naming its user, as a page asks it. A visitor
 * who is not logged in is sent to the login. Needs `EventAccess` via `.data()`.
 */
export const canRegisterSelf = Require.allOf(canRegister, Require.user())

const eventAdminAsUser = Require.allOf(eventAdminLevel, Require.userId())
export const userIdOrEventAdmin = Require.permission('EVENT_ADMIN').or().userId()

export const eventRegistrationAuth = {
    // Never the registrant's own: marking yourself as shown up would dodge the dots for not showing up.
    registerAttendance: eventAdminAsUser,
    setAttendance: eventAdminAsUser,
    readAttendanceCounts: eventAdminLevel,
    readNotAttended: eventAdminLevel,

    createDot: eventAdminAsUser,
    createDotsForNonattendingUsers: eventAdminAsUser,

    // Domain access only: may this session pay for *this* registration - the registrant
    // themselves, or a genuine event admin. Deliberately not eventRegistrationContract.create
    // (its canRegister branch is gated on event visibility, not userId - fine for
    // "register yourself or someone else", wrong for "spend someone else's ledger balance").
    // Provider/account-ownership rules are not this operation's business - paymentOperations.create,
    // createManual and ledgerTransactionOperations.create already own those.
    // The one paying, as `callerId`, is the session's user, or none without one. Needs
    // `{ userId, callerId }` via `.data()`.
    createPayment: Require.allOf(userIdOrEventAdmin, Require.callerIdOrNone()),
} as const

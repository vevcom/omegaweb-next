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

export const userIdOrEventAdmin = Require.permission('EVENT_ADMIN').or().userId()

/** Administrating the event, by one who names themselves as the one who did it. */
export const eventAdminAsUser = Require.allOf(eventAdminLevel, Require.userId())

/**
 * Acting on your own registration. A guest registration has no user behind it, so it is no one's
 * own, and is refused with what the entry says of a guest.
 */
export const ownRegistration = (guestRefusal: string) => Require.custom<{ registrantId: number | null }>(
    ({ session, registrantId }) => {
        if (registrantId === null) return { success: false, errorMessage: guestRefusal }
        const own = Require.userId().data({ userId: registrantId }).auth(session)
        return own.authorized ? { success: true } : { success: false, errorMessage: own.getErrorMessage }
    }
)

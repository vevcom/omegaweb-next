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

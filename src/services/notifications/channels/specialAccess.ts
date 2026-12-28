import { Require } from '@/auth/authorizer/Require'
import type { Permission } from '@/prisma-generated-pn-types'

/** Who has access to a special channel, which its owner says: every user, or those holding a permission. */
export type SpecialChannelAccess = 'EVERY_USER' | { permission: Permission }

/** The authorizer of `readSpecial` for a channel with the access. */
export function readsSpecialChannel(access: SpecialChannelAccess) {
    return access === 'EVERY_USER' ? Require.user() : Require.user().permission(access.permission)
}

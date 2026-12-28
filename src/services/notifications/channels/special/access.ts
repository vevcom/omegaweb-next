import '@ow-server-only'
import { accessOfSpecialChannel } from './operations'
import { everyUserWhere } from '@/auth/visibility/everyUserWhere'
import { holdsPermissionWhere } from '@/services/permissions/holdsPermissionWhere'
import type { ChannelAccessArgs } from '@/services/notifications/channels/types'
import type { Prisma } from '@/prisma-generated-pn-types'

/** The users with access to a special channel, as its owner says it. */
export function usersOfSpecialChannelWhere({ channel, defaultPermissions }: ChannelAccessArgs): Prisma.UserWhereInput {
    const access = accessOfSpecialChannel(channel)
    return access === 'EVERY_USER' ? everyUserWhere : holdsPermissionWhere(access.permission, defaultPermissions)
}

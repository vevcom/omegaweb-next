import '@ow-server-only'
import { specialNotificationChannelOperations } from './operations'
import { everyUserWhere } from '@/auth/visibility/everyUserWhere'
import { eventKindNotificationChannels } from '@/services/events/notifications/kindChannels'
import { holdsPermissionWhere } from '@/services/permissions/holdsPermissionWhere'
import type { ChannelAccessArgs } from '@/services/notifications/channels/types'
import type { NotificationChannel, Prisma } from '@/prisma-generated-pn-types'

/** The users with access to a special channel, as its owner says it. */
export function usersOfSpecialChannelWhere({ channel, defaultPermissions }: ChannelAccessArgs): Prisma.UserWhereInput {
    const access = implementationOf(channel)?.access
    if (!access) return { id: { in: [] } }
    return access === 'EVERY_USER' ? everyUserWhere : holdsPermissionWhere(access.permission, defaultPermissions)
}

function implementationOf({ special, eventKind }: Pick<NotificationChannel, 'special' | 'eventKind'>) {
    if (special) return specialNotificationChannelOperations.channels[special]
    return eventKind && eventKindNotificationChannels[eventKind]
}

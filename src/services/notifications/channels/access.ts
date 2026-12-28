import '@ow-server-only'
import { usersOfManualChannelWhere } from './manual/access'
import { usersOfSpecialChannelWhere } from './special/access'
import { everyUserWhere } from '@/auth/visibility/everyUserWhere'
import { usersOfEventChannelWhere } from '@/services/events/notifications/access'
import { usersOfChatSpaceChannelWhere } from '@/services/chat/spaces/notifications/access'
import { permissionOperations } from '@/services/permissions/operations'
import type { ChannelAccessArgs, ChannelOfAccess } from './types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Awaitable } from '@/lib/awaitable'
import type { NotificationChannelPurpose, Prisma } from '@/prisma-generated-pn-types'

type AccessOfPurpose = {
    usersWhere: (args: ChannelAccessArgs) => Awaitable<Prisma.UserWhereInput>,
    /** Whether a notification that names its users reaches them without access too. */
    reachesNamed?: true,
}

/**
 * Who has access to a channel, said once for each kind, as a filter on users. It decides whether a
 * user is shown the channel, may subscribe to it and is sent what goes out in it. Each channel
 * answers for itself, whatever the one above it says.
 */
const accessOfPurpose = {
    SPECIAL: { usersWhere: usersOfSpecialChannelWhere },
    MANUAL: { usersWhere: usersOfManualChannelWhere },
    EVENT: { usersWhere: usersOfEventChannelWhere },
    // One who is removed from an event is told of it once the registration that gave access is gone.
    EVENT_INFO: { usersWhere: usersOfEventChannelWhere, reachesNamed: true },
    EVENT_GENERAL: { usersWhere: usersOfEventChannelWhere },
    CHAT_SPACE_MENTIONS: { usersWhere: usersOfChatSpaceChannelWhere },
    CHAT_SPACE_ALL: { usersWhere: usersOfChatSpaceChannelWhere },
} as const satisfies Record<NotificationChannelPurpose, AccessOfPurpose>

export type ChannelAccess = { usersWhere: Prisma.UserWhereInput, reachesNamed: boolean }

export async function readChannelAccess(args: ChannelAccessArgs): Promise<ChannelAccess> {
    const access: AccessOfPurpose = accessOfPurpose[args.channel.purpose]
    return { usersWhere: await access.usersWhere(args), reachesNamed: access.reachesNamed ?? false }
}

/** The ids of those of the channels the user has access to. */
export async function readAccessibleChannelIds(
    prisma: PrismaPossibleTransaction<false>,
    userId: number,
    channels: ChannelOfAccess[],
): Promise<Set<number>> {
    const defaultPermissions = await permissionOperations.readDefaultPermissions.internalCall({})
    const accessible = await Promise.all(channels.map(async channel => {
        const { usersWhere } = await readChannelAccess({ prisma, channel, defaultPermissions })
        if (usersWhere === everyUserWhere) return true
        return await prisma.user.count({ where: { AND: [{ id: userId }, usersWhere] } }) > 0
    }))
    return new Set(channels.filter((_, index) => accessible[index]).map(channel => channel.id))
}

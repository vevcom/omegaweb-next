import '@ow-server-only'
import { everyUserWhere } from '@/auth/visibility/everyUserWhere'
import { passesVisibilityWhere } from '@/auth/visibility/passesVisibilityWhere'
import { visibilityIncluder } from '@/services/visibility/implement'
import type { ChannelAccessArgs } from '@/services/notifications/channels/types'
import type { Prisma } from '@/prisma-generated-pn-types'

/** The users with access to a manual channel: those passing its visibility, and every user when it has none. */
export async function usersOfManualChannelWhere({ prisma, channel }: ChannelAccessArgs): Promise<Prisma.UserWhereInput> {
    if (channel.visibilityId === null) return everyUserWhere
    return passesVisibilityWhere(await prisma.visibility.findUniqueOrThrow({
        where: { id: channel.visibilityId },
        include: visibilityIncluder,
    }))
}

import type { ChannelAccessArgs } from '@/services/notifications/channels/types'
import type { Prisma } from '@/prisma-generated-pn-types'

/** The users with access to the channels of a chat space: its members. */
export function usersOfChatSpaceChannelWhere({ channel }: ChannelAccessArgs): Prisma.UserWhereInput {
    return {
        chatUser: {
            spaceMemberships: {
                some: {
                    space: {
                        destroyedAt: null,
                        OR: [{ mentionsNotificationChannelId: channel.id }, { allNotificationChannelId: channel.id }],
                    },
                },
            },
        },
    }
}

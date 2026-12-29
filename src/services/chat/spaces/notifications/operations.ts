import '@ow-server-only'
import { chatSpaceNotificationInternalContract } from './contract'
import {
    chatSpaceAllChannelMethods,
    chatSpaceChannelDescriptions,
    chatSpaceChannelNames,
    chatSpaceMentionsChannelMethods,
} from './constants'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { chatNotificationChannel } from '@/services/chat/chatNotificationChannel'
import { implementNotificationChannelsForPurpose } from '@/services/notifications/channels/implementForPurpose'
import { defineSubOperation } from '@/services/serviceOperation'
import type { ChannelsOfPurposeConfig } from '@/services/notifications/channels/implementForPurpose'
import type { ChatSpace, NotificationChannelPurpose } from '@/prisma-generated-pn-types'

type ChatSpaceChannelIds = Pick<ChatSpace, 'mentionsNotificationChannelId' | 'allNotificationChannelId'>

const channels = {
    mentions: implementForSpaces('CHAT_SPACE_MENTIONS', 'mentionsNotificationChannelId', {
        parent: chatNotificationChannel,
        description: chatSpaceChannelDescriptions.mentions,
        availableMethods: chatSpaceMentionsChannelMethods,
    }),
    all: implementForSpaces('CHAT_SPACE_ALL', 'allNotificationChannelId', {
        parent: chatNotificationChannel,
        description: chatSpaceChannelDescriptions.all,
        availableMethods: chatSpaceAllChannelMethods,
    }),
} as const

/**
 * The two channels of a chat space: one for the messages that mention a user, and one for every
 * other message in its rooms. The space makes, renames and removes them through `internal`, and
 * what is sent in them is sent from there too.
 */
export const chatSpaceNotificationOperations = {
    internal: {
        createMentionsNotification: channels.mentions.internal.createNotification,
        createAllNotification: channels.all.internal.createNotification,

        /** The space's id must be known already, since the channels are named after it, so it is reserved first. */
        createChannels: defineSubOperation(chatSpaceNotificationInternalContract.createChannels, {
            read: false,
            transaction: 'RUNS_IN',
            operation: async ({ params, data }): Promise<ChatSpaceChannelIds> => {
                const names = chatSpaceChannelNames(data.name, params.spaceId)
                // One after the other: the first makes the channel they sit under when it is not there
                // yet, and two at once would both make it.
                const mentions = await channels.mentions.internal.createAsConfigured.internalCall({
                    data: { name: names.mentions },
                })
                const all = await channels.all.internal.createAsConfigured.internalCall({ data: { name: names.all } })
                return { mentionsNotificationChannelId: mentions.id, allNotificationChannelId: all.id }
            },
        }),

        renameChannels: defineSubOperation(chatSpaceNotificationInternalContract.renameChannels, {
            read: false,
            transaction: 'RUNS_IN',
            operation: async ({ prisma, params, data }): Promise<void> => {
                const { ChatSpace, NotificationChannel } = prisma8Of(prisma).orm.public
                const space = await ChatSpace
                    .whereUnique({ id: params.spaceId })
                    .select('mentionsNotificationChannelId', 'allNotificationChannelId')
                    .firstOrThrow()
                const names = chatSpaceChannelNames(data.name, params.spaceId)
                await Promise.all([
                    { id: space.mentionsNotificationChannelId, name: names.mentions },
                    { id: space.allNotificationChannelId, name: names.all },
                ].map(({ id, name }) => orNotFound(
                    NotificationChannel.whereUnique({ id }).select('id').updateFirst({ name })
                )))
            },
        }),

        /** For once the space no longer points to them, which is to say once its row is deleted. */
        destroyChannels: defineSubOperation(chatSpaceNotificationInternalContract.destroyChannels, {
            read: false,
            operation: async ({ params }): Promise<void> => {
                const { mentionsNotificationChannelId, allNotificationChannelId } = params
                await Promise.all([
                    channels.mentions.internal.destroy.internalCall({ params: { id: mentionsNotificationChannelId } }),
                    channels.all.internal.destroy.internalCall({ params: { id: allNotificationChannelId } }),
                ])
            },
        }),
    },
} as const

function implementForSpaces(
    purpose: NotificationChannelPurpose,
    channelKey: keyof ChatSpaceChannelIds,
    channelsConfig: ChannelsOfPurposeConfig,
) {
    return implementNotificationChannelsForPurpose({
        purpose,
        channels: channelsConfig,
        ownershipCheck: async ({ prisma, channelId }) => {
            const space = await prisma8Of(prisma).orm.public.ChatSpace
                .where(row => row[channelKey].eq(channelId))
                .select('id')
                .first()
            return space !== null
        },
    })
}

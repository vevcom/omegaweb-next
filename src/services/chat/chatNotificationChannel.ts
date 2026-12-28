import '@ow-server-only'
import { chatContract } from './contract'
import { implementSpecialNotificationChannel } from '@/services/notifications/channels/implementSpecial'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOn } from '@/services/notifications/constants'

/**
 * The channel every channel of the chat sits under. Nothing is sent in it directly. No channel of the chat offers the
 * feed, where a message each would drown the rest.
 */
export const chatNotificationChannel = implementSpecialNotificationChannel(
    chatContract.chatNotificationChannel,
    {
        special: 'CHAT',
        parent: rootNotificationChannel,
        access: 'EVERY_USER',
        config: {
            name: 'Chat',
            description: 'Meldinger på chatten',
            availableMethods: { ...allNotificationMethodsOn, feed: false },
        },
    },
)

import '@ow-server-only'
import { chatCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { chatNotificationChannel } from '@/services/chat/chatNotificationChannel'
import { chatDirectAndGroupNotificationChannel } from '@/services/chat/directAndGroupNotificationChannel'

export const chatServerCapabilities = ServerCapabilities.from(chatCapabilities, {
    chatNotificationChannel: chatNotificationChannel.read,
    chatDirectAndGroupNotificationChannel: chatDirectAndGroupNotificationChannel.read,
})

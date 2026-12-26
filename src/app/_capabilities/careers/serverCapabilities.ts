import '@ow-server-only'
import { careersCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { contactorNotificationChannel } from '@/services/careers/contactorNotificationChannel'

export const careersServerCapabilities = ServerCapabilities.from(careersCapabilities, {
    contactorNotificationChannel: contactorNotificationChannel.read,
})

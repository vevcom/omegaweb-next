import '@ow-server-only'
import { careersCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { contactorNotificationChannel } from '@/services/careers/contactorNotificationChannel'
import { companyPresentationNotificationChannel } from '@/services/careers/companyPresentationNotificationChannel'
import { speedInterviewNotificationChannel } from '@/services/careers/speedInterviewNotificationChannel'

export const careersServerCapabilities = ServerCapabilities.from(careersCapabilities, {
    contactorNotificationChannel: contactorNotificationChannel.read,
    eventKindNotificationChannels: {
        COMPANY_PRESENTATION: companyPresentationNotificationChannel.read,
        SPEED_INTERVIEW: speedInterviewNotificationChannel.read,
    },
})

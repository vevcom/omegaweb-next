import '@ow-server-only'
import { eventNotificationChannel } from '@/services/events/eventNotificationChannel'
import { companyPresentationNotificationChannel } from '@/services/careers/companyPresentationNotificationChannel'
import { speedInterviewNotificationChannel } from '@/services/careers/speedInterviewNotificationChannel'
import type { EventKind } from '@/prisma-generated-pn-types'
import type { SpecialNotificationChannelImplementation } from '@/services/notifications/channels/implementSpecial'

/** The channel the own channels of the events of each kind sit under. */
export const eventKindNotificationChannels = {
    ORDINARY: eventNotificationChannel,
    COMPANY_PRESENTATION: companyPresentationNotificationChannel,
    SPEED_INTERVIEW: speedInterviewNotificationChannel,
} as const satisfies Record<EventKind, SpecialNotificationChannelImplementation>

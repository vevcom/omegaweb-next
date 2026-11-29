import '@ow-server-only'
import { specialNotificationChannelContract } from './contract'
import { rootNotificationChannel } from './rootNotificationChannel'
import { implementNotificationChannelsForPurpose } from '@/services/notifications/channels/implementForPurpose'
import { eventNotificationChannel } from '@/services/events/eventNotificationChannel'
import { newOmbulNotificationChannel } from '@/services/ombul/newOmbulNotificationChannel'
import { newNewsArticleNotificationChannel } from '@/services/news/newNewsArticleNotificationChannel'
import { newJobAdNotificationChannel } from '@/services/careers/jobAds/newJobAdNotificationChannel'
import { newOmegaquoteNotificationChannel } from '@/services/omegaquotes/newOmegaquoteNotificationChannel'
import { contactorNotificationChannel } from '@/services/careers/contactorNotificationChannel'
import { chatNotificationChannel } from '@/services/chat/chatNotificationChannel'
import { chatDirectAndGroupNotificationChannel } from '@/services/chat/directAndGroupNotificationChannel'
import type { SpecialNotificationChannel } from '@/prisma-generated-pn-types'
import type { SpecialNotificationChannelImplementation } from '@/services/notifications/channels/implementSpecial'

const specialChannels = implementNotificationChannelsForPurpose({
    purpose: 'SPECIAL',
    // Every special channel is the code's, so the purpose is the whole check.
    ownershipCheck: () => true,
})

/**
 * The special channels assembled, for what needs all of them: the seeder, and the pages that show
 * the channel tree. Sending in one goes through the owning service's own implementation.
 */
export const specialNotificationChannelOperations = {
    readMany: specialChannels.internal.readMany.implement(specialNotificationChannelContract.readMany, {
        ownershipCheck: () => true,
    }),

    channels: {
        ROOT: rootNotificationChannel,
        EVENT: eventNotificationChannel,
        NEW_OMBUL: newOmbulNotificationChannel,
        NEW_NEWS_ARTICLE: newNewsArticleNotificationChannel,
        NEW_JOBAD: newJobAdNotificationChannel,
        NEW_OMEGAQUOTE: newOmegaquoteNotificationChannel,
        CONTACTOR: contactorNotificationChannel,
        CHAT: chatNotificationChannel,
        CHAT_DIRECT_AND_GROUP: chatDirectAndGroupNotificationChannel,
    } satisfies Record<SpecialNotificationChannel, SpecialNotificationChannelImplementation>,
} as const

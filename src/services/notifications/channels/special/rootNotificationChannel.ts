import '@ow-server-only'
import { specialNotificationChannelContract } from './contract'
import { implementSpecialNotificationChannel } from '@/services/notifications/channels/implementSpecial'
import { allNotificationMethodsOn } from '@/services/notifications/constants'

/** The top of the channel tree, which every other channel sits under. */
export const rootNotificationChannel = implementSpecialNotificationChannel(
    specialNotificationChannelContract.rootNotificationChannel,
    {
        special: 'ROOT',
        access: 'EVERY_USER',
        config: {
            name: 'Alle varslinger',
            description: 'Denne kanalen styrer alle varslinger',
            availableMethods: allNotificationMethodsOn,
        },
    },
)

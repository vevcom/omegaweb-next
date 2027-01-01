import '@ow-server-only'
import { versionsContract } from './contract'
import { implementSpecialNotificationChannel } from '@/services/notifications/channels/implementSpecial'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOn } from '@/services/notifications/constants'

export const newReleaseNotificationChannel = implementSpecialNotificationChannel(
    versionsContract.newReleaseNotificationChannel,
    {
        special: 'NEW_RELEASE',
        parent: rootNotificationChannel,
        access: 'EVERY_USER',
        config: {
            name: 'Ny versjon',
            description: 'Varslinger om nye versjoner av nettsiden',
            availableMethods: allNotificationMethodsOn,
        },
    },
)

import '@ow-server-only'
import { newOmegaquoteChannelAccess } from './auth'
import { omegaquoteContract } from './contract'
import { implementSpecialNotificationChannel } from '@/services/notifications/channels/implementSpecial'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOn } from '@/services/notifications/constants'

export const newOmegaquoteNotificationChannel = implementSpecialNotificationChannel(
    omegaquoteContract.newOmegaquoteNotificationChannel,
    {
        special: 'NEW_OMEGAQUOTE',
        parent: rootNotificationChannel,
        access: newOmegaquoteChannelAccess,
        config: {
            name: 'Ny Omegaquote',
            description: 'Varslinger om nye Omegaquotes',
            availableMethods: allNotificationMethodsOn,
        },
    },
)

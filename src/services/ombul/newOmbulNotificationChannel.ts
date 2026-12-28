import '@ow-server-only'
import { newOmbulChannelAccess } from './auth'
import { ombulContract } from './contract'
import { implementSpecialNotificationChannel } from '@/services/notifications/channels/implementSpecial'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOn } from '@/services/notifications/constants'

export const newOmbulNotificationChannel = implementSpecialNotificationChannel(
    ombulContract.newOmbulNotificationChannel,
    {
        special: 'NEW_OMBUL',
        parent: rootNotificationChannel,
        access: newOmbulChannelAccess,
        config: {
            name: 'Ny ombul',
            description: 'Varsling når det kommer ny ombul',
            availableMethods: allNotificationMethodsOn,
        },
    },
)

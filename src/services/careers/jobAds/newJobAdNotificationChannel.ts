import '@ow-server-only'
import { newJobAdChannelAccess } from './auth'
import { jobAdContract } from './contract'
import { implementSpecialNotificationChannel } from '@/services/notifications/channels/implementSpecial'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOn } from '@/services/notifications/constants'

export const newJobAdNotificationChannel = implementSpecialNotificationChannel(
    jobAdContract.newJobAdNotificationChannel,
    {
        special: 'NEW_JOBAD',
        parent: rootNotificationChannel,
        access: newJobAdChannelAccess,
        config: {
            name: 'Ny jobbannonse',
            description: 'Varslinger om nye jobbannonser',
            availableMethods: allNotificationMethodsOn,
        },
    },
)

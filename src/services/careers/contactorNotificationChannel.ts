import '@ow-server-only'
import { careersContract } from './contract'
import { implementSpecialNotificationChannel } from '@/services/notifications/channels/implementSpecial'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOn } from '@/services/notifications/constants'

export const contactorNotificationChannel = implementSpecialNotificationChannel(
    careersContract.contactorNotificationChannel,
    {
        special: 'CONTACTOR',
        parent: rootNotificationChannel,
        access: 'EVERY_USER',
        config: {
            name: 'Contactor',
            description: 'Her kommer det diverse informasjon fra Contactor',
            availableMethods: allNotificationMethodsOn,
            alias: 'contactor',
        },
    },
)

import '@ow-server-only'
import { eventContract } from './contract'
import { implementSpecialNotificationChannel } from '@/services/notifications/channels/implementSpecial'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOn } from '@/services/notifications/constants'

/** The channel the own channels of the ordinary events sit under. Nothing is sent in it directly. */
export const eventNotificationChannel = implementSpecialNotificationChannel(
    eventContract.eventNotificationChannel,
    {
        special: 'EVENT',
        parent: rootNotificationChannel,
        access: 'EVERY_USER',
        config: {
            name: 'Arrangementer',
            description: 'Nye arrangementer, og det som skjer med dem du er meldt på',
            availableMethods: allNotificationMethodsOn,
        },
    },
)

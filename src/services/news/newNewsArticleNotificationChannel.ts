import '@ow-server-only'
import { newsContract } from './contract'
import { implementSpecialNotificationChannel } from '@/services/notifications/channels/implementSpecial'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOn } from '@/services/notifications/constants'

export const newNewsArticleNotificationChannel = implementSpecialNotificationChannel(
    newsContract.newNewsArticleNotificationChannel,
    {
        special: 'NEW_NEWS_ARTICLE',
        parent: rootNotificationChannel,
        config: {
            name: 'Ny nyhetsartikkel',
            description: 'Varslinger om nye nyhetsartikler',
            availableMethods: allNotificationMethodsOn,
        },
    },
)

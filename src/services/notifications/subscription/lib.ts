import { notificationChannelLib } from '@/services/notifications/channels/subservice/lib'
import { notificationMethodLib } from '@/services/notifications/methods/lib'
import { allNotificationMethodsOff } from '@/services/notifications/constants'
import type { MinimizedSubscription, ResolvedSubscription } from './types'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'

export const notificationSubscriptionLib = {
    resolve,
} as const

/**
 * A user's subscription to the channels asked for, from the rows they have.
 * A row is the user's own word on a channel; a channel they have none for follows the nearest
 * channel above it they have one for, as far as it offers the methods, and nothing anywhere up the
 * chain means every method off. So the channels given must include those above the ones asked for.
 * The worker resolves recipients by the same rule, see notificationMethodLib.subscribedWhere.
 */
function resolve(
    channels: Pick<ExpandedNotificationChannel, 'id' | 'parentId' | 'availableMethods'>[],
    subscriptions: MinimizedSubscription[],
    channelIds: number[],
): Omit<ResolvedSubscription, 'hasAccess'>[] {
    const methodsByChannelId = new Map(subscriptions.map(subscription => [subscription.channelId, subscription.methods]))
    const byId = notificationChannelLib.linksById(channels)
    return channels.filter(channel => channelIds.includes(channel.id)).map(channel => {
        const decidingId = notificationChannelLib.findChainIds(channel.id, byId).find(id => methodsByChannelId.has(id))
        const methods = decidingId === undefined ? allNotificationMethodsOff : methodsByChannelId.get(decidingId)
        return {
            channelId: channel.id,
            explicit: decidingId === channel.id,
            methods: notificationMethodLib.booleanOperation(
                methods ?? allNotificationMethodsOff,
                channel.availableMethods,
                'AND',
            ),
        }
    })
}

import type { ExpandedNotificationChannel } from '@/services/notifications/types'

/** How many channels sit right under the channel. ROOT is its own parent and does not count itself. */
export function countChildren(channel: Pick<ExpandedNotificationChannel, 'id' | 'parentId' | '_count'>): number {
    return channel._count.children - (channel.parentId === channel.id ? 1 : 0)
}

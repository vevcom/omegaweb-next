import { notificationMethodsArray } from '@/services/notifications/constants'
import type {
    ExpandedNotificationChannel,
    NotificationMethodGeneral,
    NotificationMethods,
} from '@/services/notifications/types'

export const notificationChannelLib = {
    validateMethods,
    methodsNotAvailable,
    methodsWithin,
    methodsAreEqual,
    validateNewParent,
    linksById,
    findChainIds,
    findDescendantIds,
    findValidParents,
} as const

type ChannelLink = Pick<ExpandedNotificationChannel, 'id' | 'parentId'>

/** Whether every method on in `methods` is on in `availableMethods` too. */
function validateMethods(
    availableMethods: NotificationMethodGeneral,
    methods: NotificationMethodGeneral
): boolean {
    return methodsNotAvailable(availableMethods, methods).length === 0
}

/** The methods on in `methods` that are off in `availableMethods`. */
function methodsNotAvailable(
    availableMethods: NotificationMethodGeneral,
    methods: NotificationMethodGeneral
): NotificationMethods[] {
    return notificationMethodsArray.filter(method => methods[method] && !availableMethods[method])
}

/** `methods` with every method `availableMethods` has off turned off. */
function methodsWithin(
    methods: NotificationMethodGeneral,
    availableMethods: NotificationMethodGeneral
): NotificationMethodGeneral {
    return {
        email: methods.email && availableMethods.email,
        emailWeekly: methods.emailWeekly && availableMethods.emailWeekly,
        push: methods.push && availableMethods.push,
        feed: methods.feed && availableMethods.feed,
    }
}

function methodsAreEqual(lhs: NotificationMethodGeneral, rhs: NotificationMethodGeneral): boolean {
    return notificationMethodsArray.every(method => lhs[method] === rhs[method])
}

function validateNewParent(
    channelId: number,
    newParentId: number,
    channels: ExpandedNotificationChannel[]
): boolean {
    return findValidParents(channelId, channels).map(channel => channel.id).includes(newParentId)
}

/** The lookup findChainIds walks, built once for all the chains of a pass. */
function linksById(channels: ChannelLink[]): ReadonlyMap<number, ChannelLink> {
    return new Map(channels.map(channel => [channel.id, channel]))
}

/** The channel and the channels above it, nearest first, up to ROOT, which is its own parent. */
function findChainIds(channelId: number, byId: ReadonlyMap<number, ChannelLink>): number[] {
    const chain: number[] = []
    let current = byId.get(channelId)
    while (current && !chain.includes(current.id)) {
        chain.push(current.id)
        current = byId.get(current.parentId)
    }
    return chain
}

/** The channels under a channel, at any depth. */
function findDescendantIds(channelId: number, channels: ExpandedNotificationChannel[]): number[] {
    return Array.from(collectDescendantIds(channelId, channels, new Set()))
}

/**
 * The channels a channel may be moved under: every channel but itself and its descendants, as
 * putting it under one of those would cut its subtree off from ROOT.
 */
function findValidParents(
    channelId: number,
    channels: ExpandedNotificationChannel[]
): ExpandedNotificationChannel[] {
    const descendantIds = collectDescendantIds(channelId, channels, new Set())
    return channels.filter(channel => channel.id !== channelId && !descendantIds.has(channel.id))
}

function collectDescendantIds(
    channelId: number,
    channels: ExpandedNotificationChannel[],
    found: Set<number>
): Set<number> {
    // ROOT is its own parent, and the visited set guards against any other loop in the data.
    channels
        .filter(channel => channel.parentId === channelId && channel.id !== channelId && !found.has(channel.id))
        .forEach(child => {
            found.add(child.id)
            collectDescendantIds(child.id, channels, found)
        })
    return found
}

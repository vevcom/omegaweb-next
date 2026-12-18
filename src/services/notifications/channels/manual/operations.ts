import '@ow-server-only'
import { manualNotificationChannelContract } from './contract'
import { visibilityOwnedByNothing } from '@/services/visibility/constants'
import { implementNotificationChannelsForPurpose } from '@/services/notifications/channels/implementForPurpose'
import { methodsNotAvailable } from '@/services/notifications/channels/subservice/helpers'
import { notificationMethodsArray, notificationMethodsDisplayMap } from '@/services/notifications/constants'
import { ServiceError } from '@/services/error'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { NotificationMethodGeneral, NotificationMethods } from '@/services/notifications/types'

const manualChannels = implementNotificationChannelsForPurpose({
    purpose: 'MANUAL',
    // The admin pages own every manual channel, so the purpose is the whole check.
    ownershipCheck: () => true,
})

/**
 * The channels made on the admin pages. The special ones belong to the code and are neither changed
 * nor sent in from here, though a manual channel may be put under one. A manual channel offers only
 * what its parent offers, and a channel turns off no method a manual channel right under it offers.
 * An update is held to what it changes, so a channel saved before the rule can still be renamed.
 */
export const manualNotificationChannelOperations = {
    readMany: manualChannels.internal.readMany.implement(manualNotificationChannelContract.readMany, {
        ownershipCheck: () => true,
    }),

    createNotification: manualChannels.internal.createNotification.implement(
        manualNotificationChannelContract.createNotification,
        { ownershipCheck: ({ prisma, params }) => manualChannels.ownsChannel({ prisma, channelId: params.channelId }) },
    ),

    create: manualChannels.internal.create.implement(manualNotificationChannelContract.create, {
        // A new channel is manual by construction, whatever its parent is.
        ownershipCheck: () => true,
        beforeRun: ({ prisma, data }) => assertParentOffers(prisma, data.parentId, methodsOn(data.availableMethods)),
    }),

    update: manualChannels.internal.update.implement(manualNotificationChannelContract.update, {
        ownershipCheck: ({ prisma, params }) => manualChannels.ownsChannel({ prisma, channelId: params.id }),
        beforeRun: async ({ prisma, params, data }) => {
            await lockWithParent(prisma, params.id, data.parentId)
            const saved = await prisma.notificationChannel.findUniqueOrThrow({
                where: { id: params.id },
                select: { parentId: true, availableMethods: true },
            })
            // Under the same parent only the methods turned on are new to it.
            const offeredAnew = data.parentId === saved.parentId
                ? methodsNotAvailable(saved.availableMethods, data.availableMethods)
                : methodsOn(data.availableMethods)
            await assertParentOffers(prisma, data.parentId, offeredAnew)
            const turnedOff = methodsNotAvailable(data.availableMethods, saved.availableMethods)
            await assertManualChildrenKeep(prisma, params.id, turnedOff)
        },
    }),

    destroy: manualChannels.internal.destroy.implement(manualNotificationChannelContract.destroy, {
        ownershipCheck: ({ prisma, params }) => manualChannels.ownsChannel({ prisma, channelId: params.id }),
        beforeRun: async ({ prisma, params }) => {
            await prisma.visibility.deleteMany({
                where: { notifications: { some: { channelId: params.id } }, ...visibilityOwnedByNothing },
            })
        },
    }),
} as const

async function assertParentOffers(
    prisma: PrismaPossibleTransaction<false>,
    parentId: number,
    offered: NotificationMethods[],
) {
    const parent = await prisma.notificationChannel.findUniqueOrThrow({
        where: { id: parentId },
        select: { availableMethods: true },
    })
    const notOffered = offered.filter(method => !parent.availableMethods[method])
    if (notOffered.length === 0) return
    throw new ServiceError('BAD DATA', [{
        path: ['availableMethods'],
        message: `Den overordnede kanalen tilbyr ikke ${listMethods(notOffered)}.`,
    }])
}

/** The manual channels right under a channel keep what they offer, so the channel cannot turn it off. */
async function assertManualChildrenKeep(
    prisma: PrismaPossibleTransaction<false>,
    channelId: number,
    turnedOff: NotificationMethods[],
) {
    if (turnedOff.length === 0) return
    const children = await prisma.notificationChannel.findMany({
        where: { parentId: channelId, purpose: 'MANUAL' },
        select: { name: true, availableMethods: true },
        orderBy: { name: 'asc' },
    })
    const offeringMore = children.flatMap(child => {
        const stillOffered = turnedOff.filter(method => child.availableMethods[method])
        return stillOffered.length > 0 ? [`«${child.name}» (${listMethods(stillOffered)})`] : []
    })
    if (offeringMore.length === 0) return
    throw new ServiceError('BAD DATA', [{
        path: ['availableMethods'],
        message: `Kanaler under denne tilbyr fortsatt det som slås av: ${offeringMore.join(', ')}.`,
    }])
}

/**
 * Locks a channel and its parent until the update's transaction ends, so of two changes that check each other's
 * methods, such as a parent's and that of a channel right under it, the later is checked against what the earlier
 * saved. In the order of their ids, so two such changes never wait on each other.
 */
async function lockWithParent(prisma: PrismaPossibleTransaction<false>, channelId: number, parentId: number) {
    await prisma.$queryRaw`
        SELECT id FROM "NotificationChannel" WHERE id IN (${channelId}, ${parentId}) ORDER BY id FOR NO KEY UPDATE
    `
}

function methodsOn(methods: NotificationMethodGeneral) {
    return notificationMethodsArray.filter(method => methods[method])
}

function listMethods(methods: NotificationMethods[]) {
    return listWords(methods.map(method => notificationMethodsDisplayMap[method].toLowerCase()))
}

function listWords(words: string[]) {
    return words.length > 1 ? `${words.slice(0, -1).join(', ')} og ${words.at(-1)}` : words.join('')
}

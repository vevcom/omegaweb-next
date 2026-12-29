import '@ow-server-only'
import { manualNotificationChannelContract } from './contract'
import { visibilityOwnedByNothing } from '@/services/visibility/constants'
import { implementNotificationChannelsForPurpose } from '@/services/notifications/channels/implementForPurpose'
import { availableNotificationMethodIncluder } from '@/services/notifications/channels/subservice/constants'
import { notificationChannelLib } from '@/services/notifications/channels/subservice/lib'
import { notificationMethodsArray, notificationMethodsDisplayMap } from '@/services/notifications/constants'
import { defineOperation } from '@/services/serviceOperation'
import { visibilityOperations } from '@/services/visibility/operations'
import { toMatrix, visibilityIncluder } from '@/services/visibility/implement'
import { ServiceError } from '@/services/error'
import type { ChannelWithAccess } from '@/services/notifications/channels/types'
import type { VisibilityRequirement } from '@/services/visibility/types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type {
    ExpandedNotificationChannel,
    NotificationMethodGeneral,
    NotificationMethods,
} from '@/services/notifications/types'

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
    readMany: defineOperation(manualNotificationChannelContract.readMany, {
        read: true,
        operation: async ({ prisma }): Promise<ChannelWithAccess[]> => {
            const channels = await prisma.notificationChannel.findMany({
                where: { purpose: 'MANUAL' },
                include: { ...availableNotificationMethodIncluder, visibility: { include: visibilityIncluder } },
            })
            return channels.map(({ visibility, ...channel }) => ({
                ...channel,
                access: visibility ? { visibility: toMatrix(visibility) } : 'EVERY_USER',
            }))
        },
    }),

    createNotification: manualChannels.internal.createNotification.implement(
        manualNotificationChannelContract.createNotification,
        { ownershipCheck: ({ prisma, params }) => manualChannels.ownsChannel({ prisma, channelId: params.channelId }) },
    ),

    create: defineOperation(manualNotificationChannelContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data: { visibilityRequirements, ...data } }) => {
            await assertParentOffers(prisma, data.parentId, methodsOn(data.availableMethods))
            const channel = await manualChannels.internal.create.internalCall({ data })
            if (visibilityRequirements.length === 0) return channel
            return await giveVisibility(prisma, channel.id, visibilityRequirements)
        },
    }),

    update: manualChannels.internal.update.implement(manualNotificationChannelContract.update, {
        ownershipCheck: ({ prisma, params }) => manualChannels.ownsChannel({ prisma, channelId: params.id }),
        beforeRun: async ({ prisma, params, data }) => {
            await lockChannels(prisma, params.id, data.parentId)
            const saved = await prisma.notificationChannel.findUniqueOrThrow({
                where: { id: params.id },
                select: { parentId: true, availableMethods: true },
            })
            // Under the same parent only the methods turned on are new to it.
            const offeredAnew = data.parentId === saved.parentId
                ? notificationChannelLib.methodsNotAvailable(saved.availableMethods, data.availableMethods)
                : methodsOn(data.availableMethods)
            await assertParentOffers(prisma, data.parentId, offeredAnew)
            const turnedOff = notificationChannelLib.methodsNotAvailable(data.availableMethods, saved.availableMethods)
            await assertManualChildrenKeep(prisma, params.id, turnedOff)
        },
    }),

    updateVisibility: defineOperation(manualNotificationChannelContract.updateVisibility, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data: { visibilityRequirements } }) => {
            await lockChannels(prisma, params.id)
            const { purpose, visibilityId } = await prisma.notificationChannel.findUniqueOrThrow({
                where: { id: params.id },
                select: { purpose: true, visibilityId: true },
            })
            if (purpose !== 'MANUAL') {
                throw new ServiceError('DISSALLOWED', 'Bare en manuell kanal får tilgangen sin satt her.')
            }
            if (visibilityId === null) {
                await giveVisibility(prisma, params.id, visibilityRequirements)
                return
            }
            await visibilityOperations.update.internalCall({
                params: { visibilityId },
                data: { requirements: visibilityRequirements },
            })
        },
    }),

    destroy: manualChannels.internal.destroy.implement(manualNotificationChannelContract.destroy, {
        ownershipCheck: ({ prisma, params }) => manualChannels.ownsChannel({ prisma, channelId: params.id }),
        beforeRun: async ({ prisma, params }) => {
            await lockChannels(prisma, params.id)
            await prisma.visibility.deleteMany({
                where: { notifications: { some: { channelId: params.id } }, ...visibilityOwnedByNothing },
            })
            const { visibilityId } = await prisma.notificationChannel.findUniqueOrThrow({
                where: { id: params.id },
                select: { visibilityId: true },
            })
            if (visibilityId === null) return
            await prisma.notificationChannel.update({ where: { id: params.id }, data: { visibilityId: null } })
            await visibilityOperations.destroy.internalCall({ params: { visibilityId } })
        },
    }),
} as const

async function giveVisibility(
    prisma: PrismaPossibleTransaction<false>,
    channelId: number,
    requirements: VisibilityRequirement[],
): Promise<ExpandedNotificationChannel> {
    const visibility = await visibilityOperations.createWithRequirements.internalCall({ data: { requirements } })
    return await prisma.notificationChannel.update({
        where: { id: channelId },
        data: { visibilityId: visibility.id },
        include: availableNotificationMethodIncluder,
    })
}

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
 * Locks channels until the transaction ends, so of two changes to one channel, or to one and its parent, the later
 * reads what the earlier saved. In the order of their ids, so two such changes never wait on each other.
 */
async function lockChannels(prisma: PrismaPossibleTransaction<false>, ...ids: number[]) {
    await prisma.$queryRaw`
        SELECT id FROM "NotificationChannel" WHERE id = ANY(${ids}) ORDER BY id FOR NO KEY UPDATE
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

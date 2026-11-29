import '@ow-server-only'
import { manualNotificationChannelContract } from './contract'
import { visibilityOwnedByNothing } from '@/services/visibility/constants'
import { implementNotificationChannelsForPurpose } from '@/services/notifications/channels/implementForPurpose'

const manualChannels = implementNotificationChannelsForPurpose({
    purpose: 'MANUAL',
    // The admin pages own every manual channel, so the purpose is the whole check.
    ownershipCheck: () => true,
})

/**
 * The channels made on the admin pages. The special ones belong to the code and are neither changed
 * nor sent in from here, though a manual channel may be put under one.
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
    }),

    update: manualChannels.internal.update.implement(manualNotificationChannelContract.update, {
        ownershipCheck: ({ prisma, params }) => manualChannels.ownsChannel({ prisma, channelId: params.id }),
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

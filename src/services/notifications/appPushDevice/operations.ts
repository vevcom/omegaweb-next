import '@ow-server-only'
import { appPushDeviceContract } from './contract'
import { maxAppPushDevicesPerUser } from './constants'
import { defineOperation } from '@/services/serviceOperation'

export const appPushDeviceOperations = {
    /**
     * Saves the phone's app for the user. The app has one token whoever signs in in it, so a token
     * saved for someone else moves to this user. Only the user's most recently saved are kept.
     */
    create: defineOperation(appPushDeviceContract.create, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params, data }) => {
            await prisma.appPushDevice.upsert({
                where: { token: data.token },
                create: { userId: params.userId, ...data },
                update: { userId: params.userId, ...data },
            })

            const outdated = await prisma.appPushDevice.findMany({
                where: { userId: params.userId },
                orderBy: { updatedAt: 'desc' },
                skip: maxAppPushDevicesPerUser,
                select: { id: true },
            })
            await prisma.appPushDevice.deleteMany({
                where: {
                    id: {
                        in: outdated.map(device => device.id),
                    },
                },
            })
        },
    }),

    destroy: defineOperation(appPushDeviceContract.destroy, {
        read: false,
        authorizerData: async ({ params, prisma }) => {
            const { userId } = await prisma.appPushDevice.findUniqueOrThrow({
                where: { token: params.token },
                select: { userId: true },
            })
            return { userId }
        },
        operation: async ({ prisma, params }) => {
            await prisma.appPushDevice.deleteMany({
                where: { token: params.token },
            })
        },
    }),
} as const

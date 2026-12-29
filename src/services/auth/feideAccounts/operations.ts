import '@ow-server-only'
import { feideAccountInternalContract } from './contract'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineSubOperation } from '@/services/serviceOperation'
import { userPartitions } from '@/services/users/constants'

/**
 * This is an internal service meant to be called from other auth related services.
 */
export const feideAccountOperations = {
    create: defineSubOperation(feideAccountInternalContract.create, {
        read: false,
        operation: ({ prisma, data }) => prisma8Of(prisma).orm.public.FeideAccount.create(data),
    }),

    /** The user a Feide account is linked to - null when there is no account with the id. */
    readUser: defineSubOperation(feideAccountInternalContract.readUser, {
        read: true,
        operation: ({ prisma, params }) => prisma8Of(prisma).orm.public.User
            .where(({ feideAccount }) => feideAccount.some({ id: params.feideAccountId }))
            .where(userPartitions.unarchived)
            .first(),
    }),

    updateEmail: defineSubOperation(feideAccountInternalContract.updateEmail, {
        read: false,
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.FeideAccount.whereUnique({ id: params.feideAccountId }).updateFirst(data)
        ),
    }),
} as const

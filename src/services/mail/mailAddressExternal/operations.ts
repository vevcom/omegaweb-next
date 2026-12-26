import '@ow-server-only'
import { mailAddressExternalContract } from './contract'
import { defineOperation } from '@/services/serviceOperation'
import { mailTraversalOperations } from '@/services/mail/traversal/operations'
import { ServiceError } from '@/services/error'
import { userPartitions } from '@/services/users/constants'
import { readMailingListOwnerMatrices } from '@/services/mail/owned'
import type { MailAddressExternal } from '@/prisma-generated-pn-types'
import type { Prisma } from '@/prisma-generated-pn-client'

export const mailAddressExternalOperations = {
    create: defineOperation(mailAddressExternalContract.create, {
        read: false,
        operation: async ({ prisma, data }): Promise<MailAddressExternal> => {
            await assertNotAUsersEmail(prisma, data.address)
            return prisma.mailAddressExternal.create({ data })
        },
    }),

    readTraversal: mailTraversalOperations.read.mailaddressExternal.implement(mailAddressExternalContract.readTraversal, {
        authorizerData: async ({ params, prisma }) => ({
            mailingListOwnerVisibilities: await readMailingListOwnerMatrices.internalCall({ prisma }),
            markOwnedByUserId: params.markOwnedByUserId,
        }),
        ownershipCheck: () => true,
    }),

    readMany: defineOperation(mailAddressExternalContract.readMany, {
        read: true,
        authorizerData: async ({ prisma }) => ({
            mailingListOwnerVisibilities: await readMailingListOwnerMatrices.internalCall({ prisma }),
        }),
        operation: async ({ prisma }): Promise<MailAddressExternal[]> => prisma.mailAddressExternal.findMany(),
    }),

    update: defineOperation(mailAddressExternalContract.update, {
        read: false,
        operation: async ({ prisma, params, data }): Promise<MailAddressExternal> => {
            await assertNotAUsersEmail(prisma, data.address)
            return prisma.mailAddressExternal.update({
                where: { id: params.id },
                data,
            })
        },
    }),

    destroy: defineOperation(mailAddressExternalContract.destroy, {
        read: false,
        operation: async ({ prisma, params }): Promise<MailAddressExternal> =>
            prisma.mailAddressExternal.delete({
                where: { id: params.id },
            }),
    }),
} as const

/**
 * An external address is for people without a user. A user is added to a mailing list as a user, so
 * that the list follows their account when they change email.
 */
async function assertNotAUsersEmail(prisma: Prisma.TransactionClient, address: string) {
    const user = await prisma.user.findFirst({
        where: {
            email: { equals: address.trim(), mode: 'insensitive' },
            ...userPartitions.unarchived,
        },
        select: { username: true },
    })
    if (user) {
        throw new ServiceError(
            'BAD PARAMETERS',
            `Adressen tilhører brukeren ${user.username}. Legg til brukeren i stedet for en ekstern adresse.`
        )
    }
}

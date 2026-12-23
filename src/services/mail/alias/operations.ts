import '@ow-server-only'
import { mailAliasContract } from './contract'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { implementVisibilityOperations } from '@/services/visibility/implement'
import { mailTraversalOperations } from '@/services/mail/traversal/operations'
import { implementMailAddressOperations } from '@/services/mail/address/implement'
import { markOwned, ownerVisibilityIncluder, readAliasOwnerMatrices, readMembershipsToMark } from '@/services/mail/owned'
import { aliasesReceivedBy } from '@/services/mail/received'
import type { MailAlias } from '@/prisma-generated-pn-types'
import type { MailAliasWithOwned } from '@/services/mail/types'

const visibility = implementVisibilityOperations(mailAliasContract.visibility, {
    readVisibility: async ({ prisma, implementationParams, include }) => (
        await prisma.mailAlias.findUniqueOrThrow({
            where: { id: implementationParams.id },
            select: { ownerVisibility: { include } },
        })
    ).ownerVisibility,
    emptyMeans: 'REFUSED',
})

/** The data of the authorizers of an alias: its owners' matrix. */
const aliasOwnerMatrix = {
    authorizerData: async ({ implementationParams, prisma }: {
        implementationParams: { id: number },
        prisma: PrismaPossibleTransaction<false>,
    }) => ({
        visibility: await visibility.internal.readMatrix.internalCall({ prisma, params: implementationParams }),
    }),
}

/**
 * The address of an alias, see mail/address. It is moved by an owner who may also create aliases,
 * and whether its mail is forwarded is the owners' to decide.
 */
export const aliasMailAddressOperations = implementMailAddressOperations(mailAliasContract.mailAddress, {
    readMailAddress: async ({ prisma, implementationParams }) => (await prisma.mailAlias.findUniqueOrThrow({
        where: { id: implementationParams.id },
        select: { mailAddress: true },
    })).mailAddress,
    read: aliasOwnerMatrix,
    update: aliasOwnerMatrix,
    updateForwarding: aliasOwnerMatrix,
})

export const aliasOperations = {
    visibility,

    create: defineOperation(mailAliasContract.create, {
        read: false,
        authorizerData: ({ data }) => ({ ownerVisibility: { requirements: data.ownerRequirements } }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data: { ownerRequirements, localPart, domain, description } }): Promise<MailAlias> => {
            const mailAddress = await aliasMailAddressOperations.internal.create.internalCall({
                prisma,
                data: { localPart, domain },
            })
            const ownerVisibility = await visibility.internal.create.internalCall({
                prisma,
                data: { requirements: ownerRequirements },
            })
            return prisma.mailAlias.create({
                data: {
                    description,
                    mailAddress: { connect: { id: mailAddress.id } },
                    ownerVisibility: { connect: { id: ownerVisibility.id } },
                },
            })
        },
    }),

    readTraversal: mailTraversalOperations.read.alias.implement(mailAliasContract.readTraversal, {
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readMatrix.internalCall({ prisma, params: { id: params.id } }),
            markOwnedByUserId: params.markOwnedByUserId,
        }),
        ownershipCheck: () => true,
    }),

    readMany: defineOperation(mailAliasContract.readMany, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            aliasOwnerVisibilities: await readAliasOwnerMatrices.internalCall({ prisma }),
            markOwnedByUserId: params.markOwnedByUserId,
        }),
        operation: async ({ prisma, params }, prismaWhereFilter): Promise<MailAliasWithOwned[]> => {
            const [aliases, memberships] = await Promise.all([
                prisma.mailAlias.findMany({ where: prismaWhereFilter, include: ownerVisibilityIncluder }),
                readMembershipsToMark({ prisma, userId: params.markOwnedByUserId }),
            ])
            return aliases.map(alias => markOwned(alias, memberships))
        },
    }),

    /** The aliases a user receives mail on, see received.ts, for the user themselves. */
    readReceived: defineOperation(mailAliasContract.readReceived, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: ({ prisma, params }): Promise<MailAlias[]> => aliasesReceivedBy(prisma, params.userId),
    }),

    updateDescription: defineOperation(mailAliasContract.updateDescription, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readMatrix.internalCall({ prisma, params }),
        }),
        operation: async ({ prisma, params, data }): Promise<MailAlias> =>
            prisma.mailAlias.update({
                where: { id: params.id },
                data,
            }),
    }),

    destroy: defineOperation(mailAliasContract.destroy, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readMatrix.internalCall({ prisma, params }),
        }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }): Promise<MailAlias> => {
            const alias = await prisma.mailAlias.findUniqueOrThrow({
                where: { id: params.id },
                select: { notificationChannel: true, mailAddress: { select: { id: true } } },
            })

            if (alias.notificationChannel.length) {
                throw new ServiceError(
                    'BAD PARAMETERS',
                    'Kan ikke slette et e-postalias som er koblet til en varslingskanal.'
                )
            }

            const destroyed = await prisma.mailAlias.delete({
                where: { id: params.id },
            })
            await visibility.internal.destroy.internalCall({
                prisma,
                params: { visibilityId: destroyed.ownerVisibilityId },
            })
            await aliasMailAddressOperations.internal.destroy.internalCall({
                prisma,
                params: { mailAddressId: alias.mailAddress.id },
            })
            return destroyed
        },
    }),
} as const

import '@ow-server-only'
import { mailingListContract } from './contract'
import { defineOperation } from '@/services/serviceOperation'
import { implementVisibilityOperations } from '@/services/visibility/implement'
import { mailTraversalOperations } from '@/services/mail/traversal/operations'
import {
    markOwned, ownerVisibilityIncluder, readMailingListOwnerMatrices, readMembershipsToMark,
} from '@/services/mail/owned'
import type { MailingList } from '@/prisma-generated-pn-types'
import type { MailingListWithOwned } from '@/services/mail/types'

const visibility = implementVisibilityOperations(mailingListContract.visibility, {
    readVisibility: async ({ prisma, implementationParams, include }) => (
        await prisma.mailingList.findUniqueOrThrow({
            where: { id: implementationParams.id },
            select: { ownerVisibility: { include } },
        })
    ).ownerVisibility,
    emptyMeans: 'REFUSED',
})

export const mailingListOperations = {
    visibility,

    create: defineOperation(mailingListContract.create, {
        read: false,
        authorizerData: ({ data }) => ({ ownerVisibility: { requirements: data.ownerRequirements } }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, data: { ownerRequirements, ...data } }): Promise<MailingList> => {
            const ownerVisibility = await visibility.internal.create.internalCall({
                prisma,
                data: { requirements: ownerRequirements },
            })
            return prisma.mailingList.create({
                data: { ...data, ownerVisibility: { connect: { id: ownerVisibility.id } } },
            })
        },
    }),

    readTraversal: mailTraversalOperations.read.mailingList.implement(mailingListContract.readTraversal, {
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readMatrix.internalCall({ prisma, params: { id: params.id } }),
            markOwnedByUserId: params.markOwnedByUserId,
        }),
        ownershipCheck: () => true,
    }),

    readMany: defineOperation(mailingListContract.readMany, {
        read: true,
        authorizerData: async ({ params, prisma }) => ({
            mailingListOwnerVisibilities: await readMailingListOwnerMatrices.internalCall({ prisma }),
            markOwnedByUserId: params.markOwnedByUserId,
        }),
        operation: async ({ prisma, params }, prismaWhereFilter): Promise<MailingListWithOwned[]> => {
            const [lists, memberships] = await Promise.all([
                prisma.mailingList.findMany({ where: prismaWhereFilter, include: ownerVisibilityIncluder }),
                readMembershipsToMark({ prisma, userId: params.markOwnedByUserId }),
            ])
            return lists.map(list => markOwned(list, memberships))
        },
    }),

    update: defineOperation(mailingListContract.update, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readMatrix.internalCall({ prisma, params }),
        }),
        operation: async ({ prisma, params, data }): Promise<MailingList> =>
            prisma.mailingList.update({
                where: { id: params.id },
                data,
            }),
    }),

    destroy: defineOperation(mailingListContract.destroy, {
        read: false,
        authorizerData: async ({ params, prisma }) => ({
            visibility: await visibility.internal.readMatrix.internalCall({ prisma, params }),
        }),
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }): Promise<MailingList> => {
            const destroyed = await prisma.mailingList.delete({
                where: { id: params.id },
            })
            await visibility.internal.destroy.internalCall({
                prisma,
                params: { visibilityId: destroyed.ownerVisibilityId },
            })
            return destroyed
        },
    }),
} as const

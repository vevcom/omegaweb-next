import '@ow-server-only'
import { mailContract } from './contract'
import { aliasOperations } from './alias/operations'
import { mailingListOperations } from './list/operations'
import { mailAddressExternalOperations } from './mailAddressExternal/operations'
import { mailTraversalOperations } from './traversal/operations'
import { defineOperation } from '@/services/serviceOperation'
import { Smorekopp } from '@/services/error'
import { userPartitions } from '@/services/users/constants'
import type { MailListTypes } from './types'
import type {
    MailAlias,
    MailAliasMailingList,
    MailAddressExternal,
    MailingList,
    MailingListGroup,
    MailingListMailAddressExternal,
    MailingListUser,
} from '@/prisma-generated-pn-types'

export const mailOperations = {
    createAliasMailingListRelation: defineOperation(mailContract.createAliasMailingListRelation, {
        read: false,
        authorizerData: async ({ data, prisma }) => ({
            aliasVisibility: await aliasOperations.visibility.internal.readMatrix.internalCall({
                prisma,
                params: { id: data.mailAliasId },
            }),
            listVisibility: await mailingListOperations.visibility.internal.readMatrix.internalCall({
                prisma,
                params: { id: data.mailingListId },
            }),
        }),
        operation: async ({ prisma, data }): Promise<MailAliasMailingList> =>
            prisma.mailAliasMailingList.create({
                data: {
                    mailAlias: { connect: { id: data.mailAliasId } },
                    mailingList: { connect: { id: data.mailingListId } },
                },
            }),
    }),

    createMailingListExternalRelation: defineOperation(mailContract.createMailingListExternalRelation, {
        read: false,
        authorizerData: async ({ data, prisma }) => ({
            listVisibility: await mailingListOperations.visibility.internal.readMatrix.internalCall({
                prisma,
                params: { id: data.mailingListId },
            }),
        }),
        operation: async ({ prisma, data }): Promise<MailingListMailAddressExternal> =>
            prisma.mailingListMailAddressExternal.create({
                data: {
                    mailingList: { connect: { id: data.mailingListId } },
                    mailAddressExternal: { connect: { id: data.mailAddressExternalId } },
                },
            }),
    }),

    createMailingListUserRelation: defineOperation(mailContract.createMailingListUserRelation, {
        read: false,
        authorizerData: async ({ data, prisma }) => ({
            listVisibility: await mailingListOperations.visibility.internal.readMatrix.internalCall({
                prisma,
                params: { id: data.mailingListId },
            }),
            userId: data.userId,
        }),
        operation: async ({ prisma, data }): Promise<MailingListUser> =>
            prisma.mailingListUser.create({
                data: {
                    mailingList: { connect: { id: data.mailingListId } },
                    user: { connect: { id: data.userId } },
                },
            }),
    }),

    createMailingListGroupRelation: defineOperation(mailContract.createMailingListGroupRelation, {
        read: false,
        authorizerData: async ({ data, prisma }) => ({
            listVisibility: await mailingListOperations.visibility.internal.readMatrix.internalCall({
                prisma,
                params: { id: data.mailingListId },
            }),
            groupId: data.groupId,
        }),
        operation: async ({ prisma, data }): Promise<MailingListGroup> =>
            prisma.mailingListGroup.create({
                data: {
                    mailingList: { connect: { id: data.mailingListId } },
                    group: { connect: { id: data.groupId } },
                },
            }),
    }),

    destroyAliasMailingListRelation: defineOperation(mailContract.destroyAliasMailingListRelation, {
        read: false,
        authorizerData: async ({ data, prisma }) => ({
            aliasVisibility: await aliasOperations.visibility.internal.readMatrix.internalCall({
                prisma,
                params: { id: data.mailAliasId },
            }),
            listVisibility: await mailingListOperations.visibility.internal.readMatrix.internalCall({
                prisma,
                params: { id: data.mailingListId },
            }),
        }),
        operation: async ({ prisma, data }): Promise<MailAliasMailingList> =>
            prisma.mailAliasMailingList.delete({
                where: {
                    mailAliasId_mailingListId: data,
                },
            }),
    }),

    destroyMailingListExternalRelation: defineOperation(mailContract.destroyMailingListExternalRelation, {
        read: false,
        authorizerData: async ({ data, prisma }) => ({
            listVisibility: await mailingListOperations.visibility.internal.readMatrix.internalCall({
                prisma,
                params: { id: data.mailingListId },
            }),
        }),
        operation: async ({ prisma, data }): Promise<MailingListMailAddressExternal> =>
            prisma.mailingListMailAddressExternal.delete({
                where: {
                    mailingListId_mailAddressExternalId: data,
                },
            }),
    }),

    destroyMailingListUserRelation: defineOperation(mailContract.destroyMailingListUserRelation, {
        read: false,
        authorizerData: async ({ data, prisma }) => ({
            listVisibility: await mailingListOperations.visibility.internal.readMatrix.internalCall({
                prisma,
                params: { id: data.mailingListId },
            }),
            userId: data.userId,
        }),
        operation: async ({ prisma, data }): Promise<MailingListUser> =>
            prisma.mailingListUser.delete({
                where: {
                    mailingListId_userId: data,
                },
            }),
    }),

    destroyMailingListGroupRelation: defineOperation(mailContract.destroyMailingListGroupRelation, {
        read: false,
        authorizerData: async ({ data, prisma }) => ({
            listVisibility: await mailingListOperations.visibility.internal.readMatrix.internalCall({
                prisma,
                params: { id: data.mailingListId },
            }),
            groupId: data.groupId,
        }),
        operation: async ({ prisma, data }): Promise<MailingListGroup> =>
            prisma.mailingListGroup.delete({
                where: {
                    mailingListId_groupId: data,
                },
            }),
    }),

    /** Only the relations of the list to users are touched, so users on it through a group stay on it. */
    setMailingListUsers: defineOperation(mailContract.setMailingListUsers, {
        read: false,
        transaction: 'OPENS',
        operation: ({ prisma, params, data }) => prisma.$transaction(async tx => {
            const mailingListId = params.mailingListId
            await tx.mailingList.findUniqueOrThrow({ where: { id: mailingListId }, select: { id: true } })
            await tx.mailingListUser.deleteMany({
                where: { mailingListId, userId: { notIn: data.userIds }, user: userPartitions.unarchived },
            })
            await tx.mailingListUser.createMany({
                data: data.userIds.map(userId => ({ mailingListId, userId })),
                skipDuplicates: true,
            })
        }),
    }),

    readGroupTraversal: mailTraversalOperations.read.group.implement(mailContract.readGroupTraversal, {
        authorizerData: ({ params }) => ({
            groupId: params.id,
            markOwnedByUserId: params.markOwnedByUserId,
        }),
        ownershipCheck: () => true,
    }),

    readUserTraversal: mailTraversalOperations.read.user.implement(mailContract.readUserTraversal, {
        authorizerData: ({ params }) => ({
            userId: params.id,
            markOwnedByUserId: params.markOwnedByUserId,
        }),
        ownershipCheck: () => true,
    }),

    /**
     * What the session may wire: of aliases, lists and external addresses, those it may list, and
     * none of a kind it may not.
     */
    readMailOptions: defineOperation(mailContract.readMailOptions, {
        read: true,
        operation: async (): Promise<{
            alias: MailAlias[],
            mailingList: MailingList[],
            mailaddressExternal: MailAddressExternal[],
        }> => {
            const [alias, mailingList, mailaddressExternal] = await Promise.all([
                noneWhenUnauthorized(aliasOperations.readMany({ params: {} })),
                noneWhenUnauthorized(mailingListOperations.readMany({ params: {} })),
                noneWhenUnauthorized(mailAddressExternalOperations.readMany({})),
            ])

            return { alias, mailingList, mailaddressExternal }
        },
    }),
} as const

/** The traversal read of each type of node, for a page that gets the type from its url. */
export const mailTraversalReadOfType = {
    alias: aliasOperations.readTraversal,
    mailingList: mailingListOperations.readTraversal,
    mailaddressExternal: mailAddressExternalOperations.readTraversal,
    group: mailOperations.readGroupTraversal,
    user: mailOperations.readUserTraversal,
} as const satisfies Record<MailListTypes, unknown>

function noneWhenUnauthorized<Row>(read: Promise<Row[]>): Promise<Row[]> {
    return read.catch((error: unknown) => {
        if (error instanceof Smorekopp && error.errorCode === 'UNAUTHORIZED') return []
        throw error
    })
}

import '@ow-server-only'
import { assertGroupValidity } from './assertGroupValidity'
import { groupContract, groupInternalContract } from './contract'
import { membershipFilterSelection, readGroupsOfUserIncluder } from './constants'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { getMembershipFilter } from '@/auth/getMembershipFilter'
import { invalidateManyUserSessionData } from '@/services/auth/invalidateSession'
import type { MembershipFiltered } from './types'

/**
 * The few group operations that are inherently cross-type (building a session, resolving the groups
 * behind a locker reservation, deleting a group whose type row is gone). No group type implements them.
 */
export const groupOperations = {
    /**
     * The memberships of one user across every group type, filtered by order:
     * - a number: only memberships of that order
     * - 'ACTIVE': only active memberships
     * - 'ALL' or left out: every membership
     *
     * Cross-type on purpose - it builds the session, which has to know every group the user is in
     * regardless of type. It is a sub-operation because the session cannot yet be authorized
     * against at the point it is read.
     */
    readMembershipsOfUserOfAllTypes: defineSubOperation(groupInternalContract.readMembershipsOfUserOfAllTypes, {
        read: true,
        operation: async ({ prisma, params }): Promise<MembershipFiltered[]> => prisma.membership.findMany({
            where: {
                userId: params.userId,
                ...(params.order ? getMembershipFilter(params.order) : {}),
            },
            select: membershipFilterSelection,
        })
    }),

    /**
     * Cross-type: every group the user is or has been a member of, those they have left too, with its type
     * relation resolved.
     */
    readGroupsOfUser: defineOperation(groupContract.readGroupsOfUser, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }) => {
            const memberships = await prisma.membership.findMany({
                where: {
                    userId: params.userId,
                },
                include: {
                    group: {
                        include: readGroupsOfUserIncluder,
                    },
                },
            })

            return memberships.map(membership => assertGroupValidity(membership.group))
        },
    }),

    /**
     * Deletes a group whose group type row has just been deleted in the same transaction. Its
     * memberships and permissions go with it, so the users it returns - everyone who held a
     * membership - carry permissions in their sessions that no longer exist. The caller invalidates
     * those sessions once the transaction has committed.
     */
    destroy: defineSubOperation(groupInternalContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            const memberships = await prisma.membership.findMany({
                where: { groupId: params.groupId },
                select: { userId: true },
                distinct: ['userId'],
            })
            await prisma.group.delete({ where: { id: params.groupId } })
            await invalidateManyUserSessionData(prisma, memberships.map(membership => membership.userId))
        },
    }),
} as const

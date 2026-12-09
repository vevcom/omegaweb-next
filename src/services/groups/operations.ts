import '@ow-server-only'
import { assertGroupValidity } from './assertGroupValidity'
import { groupSchemas } from './schemas'
import { membershipFilterSelection, readGroupsOfUserIncluder } from './constants'
import { userPartitions } from '@/services/users/constants'
import { defineSubOperation } from '@/services/serviceOperation'
import { getMembershipFilter } from '@/auth/getMembershipFilter'
import { invalidateManyUserSessionData } from '@/services/auth/invalidateSession'
import type { MembershipFiltered } from './types'
import type { UserBasic } from '@/services/users/types'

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
    readMembershipsOfUserOfAllTypes: defineSubOperation({
        paramsSchema: () => groupSchemas.params.readMembershipsOfUserOfAllTypes,
        operation: () => async ({ prisma, params }): Promise<MembershipFiltered[]> => prisma.membership.findMany({
            where: {
                userId: params.userId,
                ...(params.order ? getMembershipFilter(params.order) : {}),
            },
            select: membershipFilterSelection,
        })
    }),

    /**
     * Cross-type: resolves the users behind a set of groups, used to work out who a locker
     * reservation covers. Only active memberships count: a former member is not behind the group.
     */
    readUsersOfGroups: defineSubOperation({
        paramsSchema: () => groupSchemas.params.readUsersOfGroups,
        operation: () => async ({ prisma, params }): Promise<Pick<UserBasic, 'id'>[]> => {
            const memberships = await prisma.membership.findMany({
                where: {
                    active: true,
                    user: userPartitions.unarchived,
                    OR: params.groups.map(({ admin, groupId }) => ({
                        admin: admin !== true ? undefined : true,
                        groupId,
                    })),
                },
                select: {
                    user: {
                        select: { id: true },
                    }
                }
            })

            return memberships.map(({ user }) => user)
        }
    }),

    /**
     * Cross-type: every group the user is a member of, with its type relation resolved.
     */
    readGroupsOfUser: defineSubOperation({
        paramsSchema: () => groupSchemas.params.readGroupsOfUser,
        operation: () => async ({ prisma, params }) => {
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
    destroy: defineSubOperation({
        paramsSchema: () => groupSchemas.params.destroy,
        operation: () => async ({ prisma, params }) => {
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

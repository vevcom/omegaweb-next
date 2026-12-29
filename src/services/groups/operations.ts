import '@ow-server-only'
import { assertGroupValidity } from './assertGroupValidity'
import { groupContract, groupInternalContract } from './contract'
import { membershipFieldsToExpose } from './constants'
import { expandGroup, withExpansion } from './expandGroup'
import { withNameRelations } from './withNameRelations'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { invalidateManyUserSessionData } from '@/services/auth/invalidateSession'
import { optionalFilters } from '@prisma/orm-postgres/orm-client'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { ExpandedGroupsOfAllTypes, MembershipFiltered } from './types'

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
        operation: async ({ prisma, params: { userId, order } }): Promise<MembershipFiltered[]> => (
            await prisma8Of(prisma).orm.public.Membership
                .where({ userId })
                .with(optionalFilters({
                    active: order === 'ACTIVE' ? true : undefined,
                    order: typeof order === 'number' ? order : undefined,
                }))
                .select(...membershipFieldsToExpose)
                .all()
        )
    }),

    /**
     * Cross-type: every group the user is or has been a member of, those they have left too, with its type
     * relation resolved.
     */
    readGroupsOfUser: defineOperation(groupContract.readGroupsOfUser, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params }) => {
            const memberships = await prisma8Of(prisma).orm.public.Membership
                .where({ userId: params.userId })
                .select('groupId')
                .include('group', group => group.with(withNameRelations))
                .all()

            return memberships.map(membership => assertGroupValidity(linked('Membership', membership).group))
        },
    }),

    /**
     * The expanded groups of the group types asked for, in one read however many types that is, and `null` for each
     * other type.
     */
    readExpandedOfTypes: defineSubOperation(groupInternalContract.readExpandedOfTypes, {
        read: true,
        operation: async ({ prisma, params }): Promise<ExpandedGroupsOfAllTypes> => {
            const groups = await prisma8Of(prisma).orm.public.Group
                .with(withExpansion)
                .where(({ groupType }) => groupType.in(params.groupTypes))
                .orderBy(({ id }) => id.asc())
                .all()
            const expanded = groups.map(expandGroup)
            const ofType = (groupType: GroupType) => (
                params.groupTypes.includes(groupType) ? expanded.filter(group => group.groupType === groupType) : null
            )

            return {
                CLASS: ofType('CLASS'),
                COMMITTEE: ofType('COMMITTEE'),
                INTEREST_GROUP: ofType('INTEREST_GROUP'),
                MANUAL_GROUP: ofType('MANUAL_GROUP'),
                OMEGA_MEMBERSHIP_GROUP: ofType('OMEGA_MEMBERSHIP_GROUP'),
                STUDY_PROGRAMME: ofType('STUDY_PROGRAMME'),
                REVUE_SUB_GROUP: ofType('REVUE_SUB_GROUP'),
            }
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
            const { Group, Membership } = prisma8Of(prisma).orm.public
            const memberships = await Membership
                .where({ groupId: params.groupId })
                .select('userId')
                .distinct('userId')
                .all()
            await orNotFound(Group.whereUnique({ id: params.groupId }).select('id').deleteFirst())
            await invalidateManyUserSessionData(prisma, memberships.map(membership => membership.userId))
        },
    }),
} as const

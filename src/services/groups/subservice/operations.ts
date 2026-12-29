import '@ow-server-only'
import {
    groupMemberManagementContract,
    groupMembersOrderContract,
    groupMigrationContract,
    groupStraightAwayMigrationContract,
    groupTypeContract,
} from './contract'
import { assertGroupValidity } from '@/services/groups/assertGroupValidity'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { expandGroup, withExpansion } from '@/services/groups/expandGroup'
import { isGroupPensioned, isInGroupOfType } from '@/services/groups/groupChecks'
import { membershipFieldsToExpose } from '@/services/groups/constants'
import { withNameRelations } from '@/services/groups/withNameRelations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { userPartitions } from '@/services/users/constants'
import { MigratedStraightAwayOnIncrement } from '@/services/omegaOrder/constants'
import { withCard } from '@/services/users/withShownFields'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { invalidateManyUserSessionData, invalidateOneUserSessionData } from '@/services/auth/invalidateSession'
import { inferGroupName } from '@/lib/groups/inferGroupName'
import { applyReordering } from '@/lib/reordering'
import { optionalFilters } from '@prisma/orm-postgres/orm-client'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { GroupType } from '@/prisma-generated-pn-types'
import type { ExpandedGroup } from '@/services/groups/types'

/**
 * The group operations shared by every group type.
 *
 * They are deliberately unauthorized sub-operations: a group is only ever reachable
 * through its own group type's service, which implements the ones it wants through the `implement*`
 * factories in `groups/implementGroupType.ts` - supplying its own authorizers and getting the group-type
 * ownership check for free.
 */
export const groupTypeOperations = {
    /** The read of every group of the type. */
    readExpandedOf: (type: GroupType) => defineSubOperation(groupTypeContract.readExpanded, {
        read: true,
        operation: async ({ prisma }): Promise<ExpandedGroup[]> => {
            const groups = await prisma8Of(prisma).orm.public.Group
                .with(withExpansion)
                .where({ groupType: type })
                .orderBy(({ id }) => id.asc())
                .all()

            return groups.map(expandGroup)
        }
    }),

    /**
     * Every membership the user has held in groups of the type, active or not, newest
     * order first - each with its group's display name, since that is what someone reading them is after.
     */
    readMembershipsOfUserOf: (type: GroupType) => defineSubOperation(groupTypeContract.readMembershipsOfUser, {
        read: true,
        operation: async ({ prisma, params }) => {
            const memberships = await prisma8Of(prisma).orm.public.Membership
                .where({ userId: params.userId })
                .where(isInGroupOfType(type))
                .select(...membershipFieldsToExpose, 'title')
                .include('group', group => group.with(withNameRelations))
                .orderBy(({ order }) => order.desc())
                .all()

            return memberships.map(row => {
                const { group, ...membership } = linked('Membership', row)
                return { ...membership, groupName: inferGroupName(assertGroupValidity(group)) }
            })
        }
    }),

    readMembers: defineSubOperation(groupTypeContract.readMembers, {
        read: true,
        operation: async ({ prisma, params }) => {
            const defaultProfileImage = await standardImageCollectionOperations.readStandardImage.internalCall({
                params: { standardImage: 'DEFAULT_PROFILE_IMAGE' },
            })

            const memberships = await prisma8Of(prisma).orm.public.Membership
                .where({ groupId: params.groupId })
                .with(optionalFilters({ active: params.active }))
                .where(({ user }) => user.some(userPartitions.unarchived))
                .include('user', user => user
                    .with(withCard)
                    .include('image', image => image.with(withProcessedFiles)))
                .orderBy([({ position }) => position.asc(), ({ userId }) => userId.asc()])
                .all()

            return memberships.map(row => {
                const membership = linked('Membership', row)
                return {
                    ...membership,
                    user: { ...membership.user, image: membership.user.image ?? defaultProfileImage },
                }
            })
        }
    }),

    /**
     * Adds members to the group at the given order, or at the group's current order when none is
     * given. A membership that already exists at that order is reactivated rather than duplicated.
     *
     * A group that is migrated by hand never holds active memberships below its own order, so a
     * membership added to an earlier order of one is history: it is created inactive, and an
     * existing membership there is left as it is rather than reactivated. The group types that
     * follow omega's order have no such rule - a user keeps the active membership of the order they
     * got it in - so for those the order makes no difference.
     */
    addMembers: defineSubOperation(groupMemberManagementContract.addMembers, {
        // Its writes and the session invalidation have to land together.
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const group = await readGroupOrderAndType(prisma, params.groupId)
            const order = resolveMembershipOrder(group, params.order)
            const admin = data.admin ?? false

            const active = order === group.order ||
                MigratedStraightAwayOnIncrement[group.groupType]

            const { Membership } = prisma8Of(prisma).orm.public
            const membershipsOfOrder = Membership.where({ groupId: params.groupId, order })

            if (active) {
                await membershipsOfOrder
                    .where(({ userId }) => userId.in(data.userIds))
                    .updateAndCount({ active: true, admin })
            }

            const { lastPosition } = await membershipsOfOrder
                .aggregate(aggregate => ({ lastPosition: aggregate.max('position') }))

            await Membership.createAndCount(data.userIds.map((userId, index) => ({
                groupId: params.groupId,
                userId,
                admin,
                order,
                active,
                position: (lastPosition ?? -1) + 1 + index,
            })), { onConflict: 'skip' })

            await invalidateManyUserSessionData(prisma, data.userIds)
        },
    }),

    /**
     * Deactivates the members' memberships of the given order, or of the group's current order when
     * none is given. The memberships are kept rather than deleted, so that the group's history of
     * the order stays intact.
     */
    removeMembers: defineSubOperation(groupMemberManagementContract.removeMembers, {
        // Its writes and the session invalidation have to land together.
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const group = await readGroupOrderAndType(prisma, params.groupId)
            const order = resolveMembershipOrder(group, params.order)

            await prisma8Of(prisma).orm.public.Membership
                .where({ groupId: params.groupId, order })
                .where(({ userId }) => userId.in(data.userIds))
                .updateAndCount({ active: false })

            await invalidateManyUserSessionData(prisma, data.userIds)
        },
    }),

    /**
     * Deletes a user's membership of the given order, or of the group's current order when none is given, for
     * good. Removing a member keeps the membership as the group's history, so this is for one that should never
     * have been there, at any order.
     */
    destroyMembership: defineSubOperation(groupMemberManagementContract.destroyMembership, {
        // Its write and the session invalidation have to land together.
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const group = await readGroupOrderAndType(prisma, params.groupId)
            const order = resolveMembershipOrder(group, params.order)

            await orNotFound(prisma8Of(prisma).orm.public.Membership
                .where({ groupId: params.groupId, userId: data.userId, order })
                .select('userId')
                .deleteAll()
                .first())

            await invalidateOneUserSessionData(prisma, data.userId)
        },
    }),

    /**
     * Makes a member an admin of the group, or takes it away, for the given order or the group's
     * current one.
     *
     * A group admin may administer the group itself - see `RequirePermissionOrGroupAdmin` - so the
     * user's session has to be invalidated for the change to take effect.
     */
    setMemberAdmin: defineSubOperation(groupMemberManagementContract.setMemberAdmin, {
        // Its writes and the session invalidation have to land together.
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const group = await readGroupOrderAndType(prisma, params.groupId)
            const order = resolveMembershipOrder(group, params.order)

            const membership = await orNotFound(prisma8Of(prisma).orm.public.Membership
                .where({ groupId: params.groupId, userId: data.userId, order })
                .updateAll({ admin: data.admin })
                .first())

            await invalidateOneUserSessionData(prisma, data.userId)
            return membership
        },
    }),

    /**
     * Sets a member's title within the group - "Leder", "Kasserer" and so on - for the given order
     * or the group's current one.
     *
     * Unlike the admin flag the title is not part of the session (see `membershipFieldsToExpose`),
     * so no session has to be invalidated for it.
     */
    setMemberTitle: defineSubOperation(groupMemberManagementContract.setMemberTitle, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const group = await readGroupOrderAndType(prisma, params.groupId)
            const order = resolveMembershipOrder(group, params.order)

            return await orNotFound(prisma8Of(prisma).orm.public.Membership
                .where({ groupId: params.groupId, userId: data.userId, order })
                .updateAll({ title: data.title })
                .first())
        }
    }),

    /**
     * Sets the order the memberships of the given order, or of the group's current one, are listed
     * in. The list must hold every member `readMembers` lists for that order, inactive ones included.
     */
    reorderMembers: defineSubOperation(groupMembersOrderContract.reorderMembers, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const group = await readGroupOrderAndType(prisma, params.groupId)
            const order = resolveMembershipOrder(group, params.order)

            const membershipsOfOrder = prisma8Of(prisma).orm.public.Membership
                .where({ groupId: params.groupId, order })
                .select('userId')

            const memberships = await membershipsOfOrder
                .where(({ user }) => user.some(userPartitions.unarchived))
                .all()
            await applyReordering(
                data.userIds,
                memberships.map(membership => membership.userId),
                (userId, position) => orNotFound(membershipsOfOrder.where({ userId }).updateAll({ position }).first()),
            )
        },
    }),

    /**
     * Retires a group instead of migrating it, or brings a retired one back.
     *
     * Pensioning ends the group: every active membership is deactivated, and the group stops counting
     * towards the requirements for incrementing omega - it is no longer something anyone is waiting
     * to migrate.
     *
     * Bringing one back puts it straight into the current order. There is nothing to migrate through
     * - it has no active memberships - and leaving it behind would block the next increment.
     *
     * Only the group types that are migrated by hand implement it, so only those can be pensioned.
     */
    pension: defineSubOperation(groupMigrationContract.pension, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const { order: currentOmegaOrder } = await omegaOrderOperations.readCurrent.internalCall({})

            if (!data.pensioned && !await isGroupPensioned(prisma, params.groupId)) {
                throw new ServiceError(
                    'BAD PARAMETERS',
                    'Gruppen er ikke pensjonert og kan ikke gjenopprettes.'
                )
            }

            const { Group, Membership } = prisma8Of(prisma).orm.public
            const group = Group.whereUnique({ id: params.groupId }).select('id')
            await orNotFound(group.updateFirst({ pensioned: data.pensioned }))

            if (data.pensioned) {
                const endedMemberships = await Membership
                    .where({ groupId: params.groupId, active: true })
                    .select('userId')
                    .updateAll({ active: false })
                await invalidateManyUserSessionData(prisma, endedMemberships.map(membership => membership.userId))
                return
            }

            await orNotFound(group.updateFirst({ order: currentOmegaOrder }))
        }
    }),

    /**
     * Migrates one group that is behind the current omega order up to it, keeping the selected
     * users. Every membership of the group's old order is deactivated; the kept users additionally
     * get a fresh active membership of the new order, with the admin flag chosen for them and their
     * title carried over.
     *
     * Someone has to administer the group in the new order, so at least one of the kept members must
     * be an admin. The one exception is a group whose old order had no active members at all: there
     * is nobody to promote, so the rule cannot be met and is not applied.
     *
     * After this the group holds no active memberships below its own order.
     */
    migrateGroup: defineSubOperation(groupMigrationContract.migrateGroup, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const { order: currentOmegaOrder } = await omegaOrderOperations.readCurrent.internalCall({})
            const { order: groupOrder } = await readGroupOrderAndType(prisma, params.groupId)

            if (groupOrder >= currentOmegaOrder) {
                throw new ServiceError(
                    'BAD PARAMETERS',
                    'Gruppen er allerede migrert til nåværende orden'
                )
            }

            const { Group, Membership } = prisma8Of(prisma).orm.public
            const activeOfOldOrder = Membership.where({ groupId: params.groupId, order: groupOrder, active: true })
            const membershipsOfOldOrder = await activeOfOldOrder.select('userId', 'title', 'position').all()

            const activeUserIds = membershipsOfOldOrder.map(membership => membership.userId)
            const adminOfKeptUser = new Map(data.keep.map(kept => [kept.userId, kept.admin]))

            const notActiveMembers = data.keep
                .map(kept => kept.userId)
                .filter(userId => !activeUserIds.includes(userId))
            if (notActiveMembers.length) {
                throw new ServiceError(
                    'BAD PARAMETERS',
                    `Kan ikke beholde brukere som ikke er aktive medlemmer av gruppen: ${notActiveMembers.join(', ')}`
                )
            }

            if (activeUserIds.length && !data.keep.some(kept => kept.admin)) {
                throw new ServiceError(
                    'BAD PARAMETERS',
                    `Minst ett medlem må være admin i orden ${currentOmegaOrder}`
                )
            }

            const keptMemberships = membershipsOfOldOrder.filter(
                membership => adminOfKeptUser.has(membership.userId)
            )

            await activeOfOldOrder.updateAndCount({ active: false })

            await Membership.createAndCount(keptMemberships.map(membership => ({
                groupId: params.groupId,
                userId: membership.userId,
                admin: adminOfKeptUser.get(membership.userId) ?? false,
                title: membership.title,
                position: membership.position,
                order: currentOmegaOrder,
                active: true,
            })), { onConflict: 'skip' })

            await orNotFound(
                Group.whereUnique({ id: params.groupId }).select('id').updateFirst({ order: currentOmegaOrder })
            )

            await invalidateManyUserSessionData(prisma, activeUserIds)
        }
    }),

    /**
     * Brings every group of the type up to the current omega order at once. Memberships are left
     * alone: a user keeps the active membership of the order they got it in, and gets no membership
     * of the new order from this.
     */
    migrateStraightAwayOf: (type: GroupType) => defineSubOperation(groupStraightAwayMigrationContract.migrateGroups, {
        read: false,
        operation: async ({ prisma }) => {
            const { order: currentOmegaOrder } = await omegaOrderOperations.readCurrent.internalCall({})

            // No pensioning to account for here: only the group types migrated by hand can be
            // retired, and these follow omega whether anyone is in them or not.
            const migratedGroups = await prisma8Of(prisma).orm.public.Group
                .where({ groupType: type })
                .where(({ order }) => order.lt(currentOmegaOrder))
                .updateAndCount({ order: currentOmegaOrder })

            return { migratedGroups }
        }
    }),
} as const

type GroupOrderAndType = {
    order: number,
    groupType: GroupType,
}

async function readGroupOrderAndType(
    prisma: PrismaPossibleTransaction<false>,
    groupId: number,
): Promise<GroupOrderAndType> {
    return await prisma8Of(prisma).orm.public.Group
        .whereUnique({ id: groupId })
        .select('order', 'groupType')
        .firstOrThrow()
}

/**
 * The order the member management operations act on: the one asked for, or the group's own current
 * order when none is. A group cannot hold memberships of an order it has not reached itself, so an
 * order above the group's own is refused.
 */
function resolveMembershipOrder(group: GroupOrderAndType, order?: number): number {
    if (order === undefined) return group.order

    if (order > group.order) {
        throw new ServiceError(
            'BAD PARAMETERS',
            `Gruppen står i orden ${group.order} og kan ikke ha medlemskap i orden ${order}`
        )
    }

    return order
}

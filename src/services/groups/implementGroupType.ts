import '@ow-server-only'
import { groupTypeOperations } from './subservice/operations'
import { isGroupOfType, isGroupPensioned } from './groupChecks'
import type {
    groupMemberManagementContract,
    groupMembersOrderContract,
    groupMigrationContract,
    groupStraightAwayMigrationContract,
    groupTypeContract,
} from './subservice/contract'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { ImplementedEntry } from '@/services/serviceContract'
import type { GroupType } from '@/prisma-generated-pn-types'

/**
 * The common operations every group type implements, from its implementation of
 * `groupTypeContract`. The authorizer of `readMembers` is given the group and that of
 * `readMembershipsOfUser` the user, and that of `readExpanded` needs no data. A group type spreads
 * the result into its operations object.
 */
export function implementGroupType<ReadExpandedMark, ReadMembersMark, ReadMembershipsMark>(
    groupType: {
        readonly readExpanded: ImplementedEntry<
            GroupTypeContract['readExpanded'], ReadExpandedMark, AuthorizerAskingAtMost<NoData>, undefined
        >,
        readonly readMembers: ImplementedEntry<
            GroupTypeContract['readMembers'], ReadMembersMark, AuthorizerAskingAtMost<{ groupId: number }>, undefined
        >,
        readonly readMembershipsOfUser: ImplementedEntry<
            GroupTypeContract['readMembershipsOfUser'],
            ReadMembershipsMark,
            AuthorizerAskingAtMost<{ userId: number }>,
            undefined
        >,
    },
    type: GroupType,
) {
    return {
        readExpanded: groupTypeOperations.readExpandedOf(type).implement(groupType.readExpanded, {
            ownershipCheck: () => true,
        }),
        readMembershipsOfUser: groupTypeOperations.readMembershipsOfUserOf(type).implement(
            groupType.readMembershipsOfUser,
            {
                authorizerData: ({ params }) => ({ userId: params.userId }),
                ownershipCheck: () => true,
            },
        ),
        readMembers: groupTypeOperations.readMembers.implement(groupType.readMembers, {
            authorizerData: ({ params }) => ({ groupId: params.groupId }),
            ownershipCheck: ownershipCheckOfType(type),
        }),
    } as const
}

/**
 * The member management of a group type whose members are simply added and removed by hand
 * (committees, interest groups, manual groups, study programmes and revue sub groups), from the type's
 * implementation of `groupMemberManagementContract`. Every entry's authorizer is given the group and
 * whether it is pensioned. A type whose membership is decided elsewhere - a class through the class
 * change and bump, an omega membership group through admission - does not implement it.
 */
export function implementMemberManagement<Marks extends Record<MemberManagementKey, unknown>>(
    members: {
        readonly [Key in keyof Marks]: ImplementedEntry<
            GroupMemberManagementContract[Key & MemberManagementKey],
            Marks[Key],
            AuthorizerAskingAtMost<GroupChanged>,
            undefined
        >
    },
    type: GroupType,
) {
    const ofType = changingGroupOfType(type)
    return {
        addMembers: groupTypeOperations.addMembers.implement(members.addMembers, ofType),
        removeMembers: groupTypeOperations.removeMembers.implement(members.removeMembers, ofType),
        setMemberAdmin: groupTypeOperations.setMemberAdmin.implement(members.setMemberAdmin, ofType),
        setMemberTitle: groupTypeOperations.setMemberTitle.implement(members.setMemberTitle, ofType),
        destroyMembership: groupTypeOperations.destroyMembership.implement(members.destroyMembership, ofType),
    } as const
}

/**
 * Opt-in ordering of a group's members, for the group types whose members are listed in an order
 * someone chose, from the type's implementation of `groupMembersOrderContract.reorderMembers`, whose
 * authorizer is given the group and whether it is pensioned.
 */
export function implementReorderMembersOperation<ReorderMembersMark>(
    reorderMembers: ImplementedEntry<
        GroupMembersOrderContract['reorderMembers'], ReorderMembersMark, AuthorizerAskingAtMost<GroupChanged>, undefined
    >,
    type: GroupType,
) {
    return {
        reorderMembers: groupTypeOperations.reorderMembers.implement(reorderMembers, changingGroupOfType(type)),
    } as const
}

/**
 * Migration for the group types that are migrated one group at a time by a human picking who to
 * keep (committees, interest groups, manual groups and revue sub groups), from the type's
 * implementation of `groupMigrationContract`. A group of such a type sits at either the current
 * omega order (migrated) or one below it (not yet migrated). The authorizer of `migrateGroup` is
 * given the group and whether it is pensioned, and that of `pension` needs no data.
 */
export function implementManualMigrationPerGroup<MigrateGroupMark, PensionMark>(
    migration: {
        readonly migrateGroup: ImplementedEntry<
            GroupMigrationContract['migrateGroup'], MigrateGroupMark, AuthorizerAskingAtMost<GroupChanged>, undefined
        >,
        readonly pension: ImplementedEntry<
            GroupMigrationContract['pension'], PensionMark, AuthorizerAskingAtMost<NoData>, undefined
        >,
    },
    type: GroupType,
) {
    return {
        migrateGroup: groupTypeOperations.migrateGroup.implement(migration.migrateGroup, changingGroupOfType(type)),
        pension: groupTypeOperations.pension.implement(migration.pension, {
            ownershipCheck: ownershipCheckOfType(type),
        }),
    } as const
}

/**
 * Migration for the group types that follow omega's order without a human in the loop (omega
 * membership groups, study programmes and classes), from the type's implementation of
 * `groupStraightAwayMigrationContract`, whose authorizer needs no data. Every group of the type is
 * brought up to the current order as soon as omega increments; memberships stay where they are.
 */
export function implementStraightAwayMigration<MigrateGroupsMark>(
    migration: {
        readonly migrateGroups: ImplementedEntry<
            GroupStraightAwayMigrationContract['migrateGroups'], MigrateGroupsMark, AuthorizerAskingAtMost<NoData>, undefined
        >,
    },
    type: GroupType,
) {
    return {
        migrateGroups: groupTypeOperations.migrateStraightAwayOf(type).implement(migration.migrateGroups, {
            ownershipCheck: () => true,
        }),
    } as const
}

/**
 * The ownership check shared by every common operation addressing a single group: the group must be
 * of the implementing type. Without it a group type's operations would reach every group in the
 * system, which is exactly what the split into per-type services is meant to prevent.
 */
function ownershipCheckOfType(type: GroupType) {
    return ({ prisma, params }: {
        prisma: PrismaPossibleTransaction<false>,
        params: { groupId: number },
    }) => isGroupOfType(prisma, params.groupId, type)
}

/** What every entry that changes one group is implemented with. */
function changingGroupOfType(type: GroupType) {
    return {
        authorizerData: async ({ prisma, params }: {
            prisma: PrismaPossibleTransaction<false>,
            params: { groupId: number },
        }): Promise<GroupChanged> => ({
            groupId: params.groupId,
            pensioned: await isGroupPensioned(prisma, params.groupId),
        }),
        ownershipCheck: ownershipCheckOfType(type),
    }
}

type GroupChanged = { groupId: number, pensioned: boolean }

type NoData = Record<never, never>

/** An authorizer that needs no more than `Data`, which the factory gives it. One that needs less ignores the rest. */
type AuthorizerAskingAtMost<Data extends object> =
    RequireBuilder<Data, never, UserGuaranteeOption, UserGuaranteeOption>

type GroupTypeContract = typeof groupTypeContract
type GroupMigrationContract = typeof groupMigrationContract
type GroupMemberManagementContract = typeof groupMemberManagementContract
type MemberManagementKey = Exclude<keyof GroupMemberManagementContract, 'implement'>
type GroupMembersOrderContract = typeof groupMembersOrderContract
type GroupStraightAwayMigrationContract = typeof groupStraightAwayMigrationContract

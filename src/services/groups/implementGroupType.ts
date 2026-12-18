import '@ow-server-only'
import { groupTypeOperations } from './subservice/operations'
import { isGroupOfType, isGroupPensioned } from './groupChecks'
import { groupStraightAwayMigrationContract, groupTypeContract } from './subservice/contract'
import { defineSubOperation } from '@/services/serviceOperation'
import type { groupMemberManagementContract, groupMembersOrderContract, groupMigrationContract } from './subservice/contract'
import type { AuthorizerDataConfig, PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { AnySubContractEntry, ImplementedEntry, Rule } from '@/services/serviceContract'
import type { GroupType } from '@/prisma-generated-pn-types'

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

/**
 * The common operations every group type implements, from its implementation of
 * `groupTypeContract`. Each entry is given the data its rule still needs, as `authorizerData` is
 * given to an entry's `implement`. A group type spreads the result into its operations object.
 */
export function implementGroupType<
    ReadExpandedRule extends Rule,
    ReadMembersRule extends Rule,
    ReadMembershipsRule extends Rule,
    ReadExpandedMark,
    ReadMembersMark,
    ReadMembershipsMark,
>(
    groupType: {
        readonly readExpanded: ImplementedEntry<
            GroupTypeContract['readExpanded'], ReadExpandedMark, ReadExpandedRule, undefined
        >,
        readonly readMembers: ImplementedEntry<
            GroupTypeContract['readMembers'], ReadMembersMark, ReadMembersRule, undefined
        >,
        readonly readMembershipsOfUser: ImplementedEntry<
            GroupTypeContract['readMembershipsOfUser'], ReadMembershipsMark, ReadMembershipsRule, undefined
        >,
    },
    { type, ruleData }: {
        type: GroupType,
        ruleData: {
            readExpanded: EntryData<GroupTypeContract['readExpanded'], NoInfer<ReadExpandedRule>>,
            readMembers: EntryData<GroupTypeContract['readMembers'], NoInfer<ReadMembersRule>>,
            readMembershipsOfUser: EntryData<GroupTypeContract['readMembershipsOfUser'], NoInfer<ReadMembershipsRule>>,
        },
    },
) {
    const readExpanded = defineSubOperation(groupTypeContract.readExpanded, {
        operation: ({ prisma }) => groupTypeOperations.readExpandedOfType.internalCall({
            prisma,
            operationImplementationFields: { type },
        }),
    })
    const readMembershipsOfUser = defineSubOperation(groupTypeContract.readMembershipsOfUser, {
        operation: ({ prisma, params }) => groupTypeOperations.readMembershipsOfUserOfType.internalCall({
            prisma,
            params,
            operationImplementationFields: { type },
        }),
    })

    return {
        readExpanded: readExpanded.implement(groupType.readExpanded, {
            ...ruleData.readExpanded,
            ownershipCheck: () => true,
        }),
        readMembershipsOfUser: readMembershipsOfUser.implement(groupType.readMembershipsOfUser, {
            ...ruleData.readMembershipsOfUser,
            ownershipCheck: () => true,
        }),
        readMembers: groupTypeOperations.readMembers.implement(groupType.readMembers, {
            ...ruleData.readMembers,
            ownershipCheck: ownershipCheckOfType(type),
        }),
    } as const
}

/**
 * The member management of a group type whose members are simply added and removed by hand
 * (committees, interest groups, manual groups, study programmes and revue sub groups), from the type's
 * implementation of `groupMemberManagementContract`. A type whose membership is decided elsewhere - a
 * class through the class change and bump, an omega membership group through admission - does not
 * implement it.
 */
export function implementMemberManagement<
    AddMembersRule extends Rule,
    RemoveMembersRule extends Rule,
    SetMemberAdminRule extends Rule,
    SetMemberTitleRule extends Rule,
    DestroyMembershipRule extends Rule,
    AddMembersMark,
    RemoveMembersMark,
    SetMemberAdminMark,
    SetMemberTitleMark,
    DestroyMembershipMark,
>(
    members: {
        readonly addMembers: ImplementedEntry<
            GroupMemberManagementContract['addMembers'], AddMembersMark, AddMembersRule, undefined
        >,
        readonly removeMembers: ImplementedEntry<
            GroupMemberManagementContract['removeMembers'], RemoveMembersMark, RemoveMembersRule, undefined
        >,
        readonly setMemberAdmin: ImplementedEntry<
            GroupMemberManagementContract['setMemberAdmin'], SetMemberAdminMark, SetMemberAdminRule, undefined
        >,
        readonly setMemberTitle: ImplementedEntry<
            GroupMemberManagementContract['setMemberTitle'], SetMemberTitleMark, SetMemberTitleRule, undefined
        >,
        readonly destroyMembership: ImplementedEntry<
            GroupMemberManagementContract['destroyMembership'], DestroyMembershipMark, DestroyMembershipRule, undefined
        >,
    },
    { type, ruleData }: {
        type: GroupType,
        ruleData: {
            addMembers: EntryData<GroupMemberManagementContract['addMembers'], NoInfer<AddMembersRule>>,
            removeMembers: EntryData<GroupMemberManagementContract['removeMembers'], NoInfer<RemoveMembersRule>>,
            setMemberAdmin: EntryData<GroupMemberManagementContract['setMemberAdmin'], NoInfer<SetMemberAdminRule>>,
            setMemberTitle: EntryData<GroupMemberManagementContract['setMemberTitle'], NoInfer<SetMemberTitleRule>>,
            destroyMembership: EntryData<
                GroupMemberManagementContract['destroyMembership'], NoInfer<DestroyMembershipRule>
            >,
        },
    },
) {
    return {
        addMembers: groupTypeOperations.addMembers.implement(members.addMembers, {
            ...ruleData.addMembers,
            ownershipCheck: ownershipCheckOfType(type),
        }),
        removeMembers: groupTypeOperations.removeMembers.implement(members.removeMembers, {
            ...ruleData.removeMembers,
            ownershipCheck: ownershipCheckOfType(type),
        }),
        setMemberAdmin: groupTypeOperations.setMemberAdmin.implement(members.setMemberAdmin, {
            ...ruleData.setMemberAdmin,
            ownershipCheck: ownershipCheckOfType(type),
        }),
        setMemberTitle: groupTypeOperations.setMemberTitle.implement(members.setMemberTitle, {
            ...ruleData.setMemberTitle,
            ownershipCheck: ownershipCheckOfType(type),
        }),
        destroyMembership: groupTypeOperations.destroyMembership.implement(members.destroyMembership, {
            ...ruleData.destroyMembership,
            ownershipCheck: ownershipCheckOfType(type),
        }),
    } as const
}

/**
 * Opt-in ordering of a group's members, for the group types whose members are listed in an order
 * someone chose, from the type's implementation of `groupMembersOrderContract.reorderMembers`.
 */
export function implementReorderMembersOperation<ReorderMembersRule extends Rule, ReorderMembersMark>(
    reorderMembers: ImplementedEntry<
        GroupMembersOrderContract['reorderMembers'], ReorderMembersMark, ReorderMembersRule, undefined
    >,
    { type, ruleData }: {
        type: GroupType,
        ruleData: EntryData<GroupMembersOrderContract['reorderMembers'], NoInfer<ReorderMembersRule>>,
    },
) {
    return {
        reorderMembers: groupTypeOperations.reorderMembers.implement(reorderMembers, {
            ...ruleData,
            ownershipCheck: ownershipCheckOfType(type),
        }),
    } as const
}

/**
 * Migration for the group types that are migrated one group at a time by a human picking who to
 * keep (committees, interest groups, manual groups and revue sub groups), from the type's
 * implementation of `groupMigrationContract`. A group of such a type sits at either the current
 * omega order (migrated) or one below it (not yet migrated).
 */
export function implementManualMigrationPerGroup<
    MigrateGroupRule extends Rule,
    PensionRule extends Rule,
    MigrateGroupMark,
    PensionMark,
>(
    migration: {
        readonly migrateGroup: ImplementedEntry<
            GroupMigrationContract['migrateGroup'], MigrateGroupMark, MigrateGroupRule, undefined
        >,
        readonly pension: ImplementedEntry<GroupMigrationContract['pension'], PensionMark, PensionRule, undefined>,
    },
    { type, ruleData }: {
        type: GroupType,
        ruleData: {
            migrateGroup: EntryData<GroupMigrationContract['migrateGroup'], NoInfer<MigrateGroupRule>>,
            pension: EntryData<GroupMigrationContract['pension'], NoInfer<PensionRule>>,
        },
    },
) {
    return {
        migrateGroup: groupTypeOperations.migrateGroup.implement(migration.migrateGroup, {
            ...ruleData.migrateGroup,
            ownershipCheck: ownershipCheckOfType(type),
        }),
        pension: groupTypeOperations.pension.implement(migration.pension, {
            ...ruleData.pension,
            ownershipCheck: ownershipCheckOfType(type),
        }),
    } as const
}

/**
 * Migration for the group types that follow omega's order without a human in the loop (omega
 * membership groups, study programmes and classes), from the type's implementation of
 * `groupStraightAwayMigrationContract`. Every group of the type is brought up to the current order
 * as soon as omega increments; memberships stay where they are.
 */
export function implementStraightAwayMigration<MigrateGroupsRule extends Rule, MigrateGroupsMark>(
    migration: {
        readonly migrateGroups: ImplementedEntry<
            GroupStraightAwayMigrationContract['migrateGroups'], MigrateGroupsMark, MigrateGroupsRule, undefined
        >,
    },
    { type, ruleData }: {
        type: GroupType,
        ruleData: {
            migrateGroups: EntryData<GroupStraightAwayMigrationContract['migrateGroups'], NoInfer<MigrateGroupsRule>>,
        },
    },
) {
    const migrateGroups = defineSubOperation(groupStraightAwayMigrationContract.migrateGroups, {
        operation: ({ prisma }) => groupTypeOperations.migrateStraightAwayOfType.internalCall({
            prisma,
            operationImplementationFields: { type },
        }),
    })

    return {
        migrateGroups: migrateGroups.implement(migration.migrateGroups, {
            ...ruleData.migrateGroups,
            ownershipCheck: () => true,
        }),
    } as const
}

/** The data each rule of a group type needs, for the rules that are given the group the operation addresses. */
export const ruleDataOfGroup = {
    authorizerData: ({ params }: { params: { groupId: number } }) => ({ groupId: params.groupId }),
}

/** The data each rule of a group type needs, for the rules that refuse a pensioned group. */
export const ruleDataOfPensionableGroup = {
    authorizerData: ({ params, prisma }: { params: { groupId: number }, prisma: PrismaPossibleTransaction<false> }) =>
        groupOf(prisma, params.groupId),
}

/** The data each rule of a group type needs, for the rules that are given the user whose memberships are read. */
export const ruleDataOfUser = {
    authorizerData: ({ params }: { params: { userId: number } }) => ({ userId: params.userId }),
}

async function groupOf(prisma: PrismaPossibleTransaction<false>, groupId: number) {
    return { groupId, pensioned: await isGroupPensioned(prisma, groupId) }
}

type GroupTypeContract = typeof groupTypeContract
type GroupMigrationContract = typeof groupMigrationContract
type GroupMemberManagementContract = typeof groupMemberManagementContract
type GroupMembersOrderContract = typeof groupMembersOrderContract
type GroupStraightAwayMigrationContract = typeof groupStraightAwayMigrationContract

/** The data an entry's rule still needs, required when it needs some and refused when it needs none. */
type EntryData<Entry extends AnySubContractEntry, EntryRule extends Rule> =
    AuthorizerDataConfig<Entry['params'], Entry['data'], EntryRule, false, undefined>

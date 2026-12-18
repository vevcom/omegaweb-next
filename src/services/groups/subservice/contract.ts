import { groupDataFieldSchemas, groupParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const group = groupParamsFieldSchemas.pick({ groupId: true })

/** One group at one order: the group's own current order when the order is left out. */
const groupAtOrder = groupParamsFieldSchemas.pick({ groupId: true, order: true })

const user = groupParamsFieldSchemas.pick({ userId: true })

const ofType = groupParamsFieldSchemas.pick({ type: true })

/**
 * What every group type offers of its groups. A type implements it whole in its own contract,
 * with its rule for each entry.
 */
export const groupTypeContract = defineSubContract('groupType', {
    readExpanded: {},
    readMembers: { params: groupParamsFieldSchemas.pick({ groupId: true, active: true }) },
    readMembershipsOfUser: { params: user },
})

/**
 * The members of a group, for a group type whose members are simply added and removed by hand. A type whose
 * memberships are decided elsewhere, as a class's or an omega membership group's, does not implement it.
 */
export const groupMemberManagementContract = defineSubContract('groupMemberManagement', {
    /** Every user added is an admin when `admin` says so, and no admin when it is left out. */
    addMembers: {
        params: groupAtOrder,
        data: groupDataFieldSchemas.pick({ userIds: true, admin: true }).partial({ admin: true }),
    },
    removeMembers: { params: groupAtOrder, data: groupDataFieldSchemas.pick({ userIds: true }) },
    setMemberAdmin: { params: groupAtOrder, data: groupDataFieldSchemas.pick({ userId: true, admin: true }) },
    setMemberTitle: { params: groupAtOrder, data: groupDataFieldSchemas.pick({ userId: true, title: true }) },
    destroyMembership: { params: groupAtOrder, data: groupDataFieldSchemas.pick({ userId: true }) },
})

/** The migration of a group type whose groups are migrated one at a time, by hand, and can be pensioned. */
export const groupMigrationContract = defineSubContract('groupMigration', {
    migrateGroup: { params: group, data: groupDataFieldSchemas.pick({ keep: true }) },
    pension: { params: group, data: groupDataFieldSchemas.pick({ pensioned: true }) },
})

/** The order a group's members are listed in, for a type whose members are listed in an order someone chose. */
export const groupMembersOrderContract = defineSubContract('groupMembersOrder', {
    reorderMembers: { params: groupAtOrder, data: groupDataFieldSchemas.pick({ userIds: true }) },
})

/** The migration of a group type whose groups all follow Omega's order at once. */
export const groupStraightAwayMigrationContract = defineSubContract('groupStraightAwayMigration', {
    migrateGroups: {},
})

export const groupTypeInternalContract = defineSubContract('groupTypeInternal', {
    readExpandedOfType: { params: ofType },
    readMembershipsOfUserOfType: { params: user.merge(ofType) },
    migrateStraightAwayOfType: { params: ofType },
})

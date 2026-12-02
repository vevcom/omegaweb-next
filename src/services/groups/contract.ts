import { groupSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

/**
 * What every group type offers of its groups. A type implements it whole in its own contract,
 * with its rule for each entry.
 */
export const groupTypeContract = defineSubContract('groupType', {
    readExpanded: {},
    readMembers: { params: groupSchemas.params.readMembers },
    readMembershipsOfUser: { params: groupSchemas.params.readMembershipsOfUserOfType },
})

/** The migration of a group type whose groups are migrated one at a time, by hand, and can be pensioned. */
export const groupMigrationContract = defineSubContract('groupMigration', {
    migrateGroup: { params: groupSchemas.params.migrateGroup, data: groupSchemas.data.migrateGroup },
    pension: { params: groupSchemas.params.pension, data: groupSchemas.data.pension },
})

/** The order a group's members are listed in, for a type whose members are listed in an order someone chose. */
export const groupMembersOrderContract = defineSubContract('groupMembersOrder', {
    reorderMembers: { params: groupSchemas.params.reorderMembers, data: groupSchemas.data.reorderMembers },
})

/** The migration of a group type whose groups all follow Omega's order at once. */
export const groupStraightAwayMigrationContract = defineSubContract('groupStraightAwayMigration', {
    migrateGroups: {},
})

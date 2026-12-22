import {
    implementGroupType,
    implementManualMigrationPerGroup,
    implementMemberManagement,
} from '@/services/groups/implementGroupType'
import {
    groupMemberManagementContract,
    groupMigrationContract,
    groupStraightAwayMigrationContract,
    groupTypeContract,
} from '@/services/groups/subservice/contract'
import { groupNotPensioned } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const permission = Require.permission('COMMITTEE_ADMIN')
const groupAdminUnlessPensioned = Require.allOf(Require.groupAdmin(), groupNotPensioned)
const asksForMore = Require.groupAdmin().custom<{ open: boolean }>(({ open }) => open)

const membersOf = {
    addMembers: permission,
    removeMembers: Require.groupAdmin(),
    setMemberAdmin: groupAdminUnlessPensioned,
    setMemberTitle: groupAdminUnlessPensioned,
}
const contract = defineContract('groupTypeOwner', {
    members: groupMemberManagementContract.implement({
        authorizers: { ...membersOf, destroyMembership: groupAdminUnlessPensioned },
    }),
    membersAskingForMore: groupMemberManagementContract.implement({
        authorizers: { ...membersOf, destroyMembership: asksForMore },
    }),
    readsAskingForPensioned: groupTypeContract.implement({
        authorizers: {
            readExpanded: permission,
            readMembers: groupAdminUnlessPensioned,
            readMembershipsOfUser: Require.userId(),
        },
    }),
    pensionAskingForTheGroup: groupMigrationContract.implement({
        authorizers: { migrateGroup: groupAdminUnlessPensioned, pension: Require.groupAdmin() },
    }),
    migration: groupStraightAwayMigrationContract.implement({ authorizers: { migrateGroups: permission } }),
})

export const taken = implementMemberManagement(contract.members, 'COMMITTEE')

export const refused = [
    // @ts-expect-error An authorizer that asks for more than the group and whether it is pensioned.
    implementMemberManagement(contract.membersAskingForMore, 'COMMITTEE'),
    // @ts-expect-error A read's authorizer is given the group alone.
    implementGroupType(contract.readsAskingForPensioned, 'COMMITTEE'),
    // @ts-expect-error The authorizer of pension is given nothing.
    implementManualMigrationPerGroup(contract.pensionAskingForTheGroup, 'COMMITTEE'),
    // @ts-expect-error The implementation of another sub-contract.
    implementMemberManagement(contract.migration, 'COMMITTEE'),
]

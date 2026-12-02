import { Require } from '@/auth/authorizer/Require'
import { groupNotPensioned } from '@/services/groups/auth'

const groupAdminOrInterestGroupAdmin = Require.permission('INTEREST_GROUP_ADMIN').or().groupAdmin()

const groupAdminOrInterestGroupAdminUnlessPensioned = Require.allOf(groupAdminOrInterestGroupAdmin, groupNotPensioned)

export const interestGroupAuth = {
    create: Require.permission('INTEREST_GROUP_ADMIN'),
    read: Require.permission('INTEREST_GROUP_USE'),
    readMany: Require.permission('INTEREST_GROUP_USE'),
    readExpanded: Require.permission('INTEREST_GROUP_USE'),
    addMembers: groupAdminOrInterestGroupAdminUnlessPensioned,
    removeMembers: groupAdminOrInterestGroupAdminUnlessPensioned,
    destroyMembership: groupAdminOrInterestGroupAdminUnlessPensioned,
    setMemberAdmin: groupAdminOrInterestGroupAdminUnlessPensioned,
    setMemberTitle: groupAdminOrInterestGroupAdminUnlessPensioned,
    migrateGroup: groupAdminOrInterestGroupAdminUnlessPensioned,
    update: groupAdminOrInterestGroupAdminUnlessPensioned,
    destroy: Require.allOf(Require.permission('INTEREST_GROUP_ADMIN'), groupNotPensioned),
    pension: Require.permission('INTEREST_GROUP_ADMIN'),
    updateArticleSection: groupAdminOrInterestGroupAdminUnlessPensioned,
} as const

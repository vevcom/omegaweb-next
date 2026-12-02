import { Require } from '@/auth/authorizer/Require'
import { groupNotPensioned, requireReadMembershipsOfUser } from '@/services/groups/auth'

const revueAdmin = Require.permission('REVUE_ADMIN')

/** A revue group is pensioned when its sub group is. A committee's pension is its own, and refuses nothing here. */
const revueAdminUnlessPensioned = Require.allOf(revueAdmin, groupNotPensioned)

export const revueGroupAuth = {
    create: revueAdmin,
    addToRevue: revueAdmin,
    removeFromRevue: revueAdmin,
    readMany: revueAdmin,
    read: revueAdmin,
    readManyForNewRevue: revueAdmin,
    readManyInRevue: Require.nothing(),
    readInRevue: Require.nothing(),
    readMembersAtOrder: revueAdmin,
    update: revueAdminUnlessPensioned,
    destroy: revueAdminUnlessPensioned,
    updateArticleSection: revueAdmin.or().groupAdmin(),
    readManyOfUser: requireReadMembershipsOfUser('USERS_USE'),
    readMemberProfilesInRevue: Require.permission('USERS_USE'),
} as const

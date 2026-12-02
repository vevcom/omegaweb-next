import { Require } from '@/auth/authorizer/Require'
import { groupNotPensioned, requireReadManagedGroupMembers } from '@/services/groups/auth'

export const adminOrGroupAdmin = Require.permission('COMMITTEE_ADMIN').or().groupAdmin()

export const adminOrGroupAdminUnlessPensioned = Require.allOf(adminOrGroupAdmin, groupNotPensioned)

export const adminUnlessPensioned = Require.allOf(Require.permission('COMMITTEE_ADMIN'), groupNotPensioned)

/** Kept here, since the groups' shared code and the cms images read these rules. */
export const committeeAuth = {
    readExpanded: Require.permission('COMMITTEE_USE'),
    readMembers: requireReadManagedGroupMembers('COMMITTEE_USE'),
    addMembers: adminOrGroupAdminUnlessPensioned,
    removeMembers: adminOrGroupAdminUnlessPensioned,
    setMemberAdmin: adminOrGroupAdminUnlessPensioned,
    setMemberTitle: adminOrGroupAdminUnlessPensioned,
    destroyMembership: adminOrGroupAdminUnlessPensioned,
    imageCollection: {
        readCollection: Require.permission('COMMITTEE_ADMIN'),
        readPageOfImagesInCollection: Require.permission('COMMITTEE_ADMIN'),
    },
} as const

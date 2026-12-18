import { Require } from '@/auth/authorizer/Require'
import { groupNotPensioned, requireReadManagedGroupMembers } from '@/services/groups/auth'

export const committeeLogosImagePanelAuth = Require.permission('COMMITTEE_ADMIN')

const adminOrGroupAdmin = Require.permission('COMMITTEE_ADMIN').or().groupAdmin()

export const adminOrGroupAdminUnlessPensioned = Require.allOf(adminOrGroupAdmin, groupNotPensioned)

const adminUnlessPensioned = Require.allOf(Require.permission('COMMITTEE_ADMIN'), groupNotPensioned)

export const committeeAuth = {
    create: Require.permission('COMMITTEE_ADMIN'),
    update: adminUnlessPensioned,
    readAll: Require.permission('COMMITTEE_USE'),
    read: Require.permission('COMMITTEE_USE'),
    readMembers: requireReadManagedGroupMembers('COMMITTEE_USE'),
    readExpanded: Require.permission('COMMITTEE_USE'),
    addMembers: adminOrGroupAdminUnlessPensioned,
    removeMembers: adminOrGroupAdminUnlessPensioned,
    setMemberAdmin: adminOrGroupAdminUnlessPensioned,
    setMemberTitle: adminOrGroupAdminUnlessPensioned,
    reorderMembers: adminOrGroupAdminUnlessPensioned,
    destroyMembership: adminOrGroupAdminUnlessPensioned,
    readArticle: Require.permission('COMMITTEE_USE'),
    readParagraph: Require.permission('COMMITTEE_USE'),
    destroy: adminUnlessPensioned,
    updateParagraphContent: adminOrGroupAdminUnlessPensioned,
    updateLogo: adminOrGroupAdminUnlessPensioned,
    updateArticle: adminOrGroupAdminUnlessPensioned,
    readChatSpace: adminOrGroupAdmin,
    createChatSpace: adminOrGroupAdminUnlessPensioned,
    destroyChatSpace: adminOrGroupAdmin,
    setChatSpaceMembers: adminOrGroupAdmin,
    setChatSpaceRooms: adminOrGroupAdmin,
} as const

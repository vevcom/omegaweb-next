import { Require } from '@/auth/authorizer/Require'

export const profileImagesImagePanelAuth = Require.permission('USERS_ADMIN')

export const userFieldOrUsersAdmin = Require.permission('USERS_ADMIN').or().userField()
export const userIdOrUsersAdmin = Require.permission('USERS_ADMIN').or().userId()

export const userAuth = {
    readUserWithBalance: Require.permission('LEDGER_ADMIN').or().userField(),
    readPage: Require.permission('USERS_USE'),
    readUnarchivedPage: Require.permission('USERS_ADMIN'),
    readArchivedPage: Require.permission('USERS_ADMIN'),
    updateProfileImage: userFieldOrUsersAdmin,
    // The address a user has on our mail domains is given to them, and changed by a user admin alone.
    readVevenMailAddress: userIdOrUsersAdmin,
    updateVevenMailAddress: Require.permission('USERS_ADMIN'),
    // Whether their mail is also sent on to their private email is the user's own to decide.
    updateVevenMailAddressForwarding: userIdOrUsersAdmin,
    register: Require.userId(),
} as const

'use server'
import { makeAction } from '@/services/serverAction'
import { userOperations } from '@/services/users/operations'
import { vevenMailAddressOperations } from '@/services/users/vevenMailAddress'

/**
 * A action to read a page of users with the given details (filtering)
 * @param readPageInput - This is a) the page to read and b) the details to filter by like
 * name and groups
 * @returns
 */
export const readUserPageAction = makeAction(userOperations.readPage)
export const readUnarchivedUserPageAction = makeAction(userOperations.readUnarchivedPage)
export const readArchivedUserPageAction = makeAction(userOperations.readArchivedPage)

export const updateUserProfileImageAction = makeAction(userOperations.updateProfileImage)
export const updateVevenMailAddressAction = makeAction(vevenMailAddressOperations.update)
export const updateVevenMailAddressForwardingAction = makeAction(vevenMailAddressOperations.updateForwarding)

export const registerUserAction = makeAction(userOperations.register)

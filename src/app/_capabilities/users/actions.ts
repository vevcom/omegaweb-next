'use server'
import { userOperations } from '@/services/users/operations'
import { vevenMailAddressOperations } from '@/services/users/vevenMailAddress'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createUserAction = makeAction(userOperations.create)
export const readUserPageAction = makeAction(userOperations.readPage)
export const readUnarchivedUserPageAction = makeAction(userOperations.readUnarchivedPage)
export const readArchivedUserPageAction = makeAction(userOperations.readArchivedPage)
export const updateUserAction = makeAction(userOperations.update)
export const updateUserProfileAction = makeAction(userOperations.updateProfile)
export const updateUserThemeAction = makeAction(userOperations.updateTheme)
export const updateVevenMailAddressAction = makeAction(vevenMailAddressOperations.update)
export const updateVevenMailAddressForwardingAction = makeAction(vevenMailAddressOperations.updateForwarding)
export const updateUserBioParagraphContentAction = makeAction(userOperations.updateBioParagraphContent)
export const connectStudentCardAction = makeAction(userOperations.connectStudentCard)
export const disconnectStudentCardAction = makeAction(userOperations.disconnectStudentCard)
export const archiveUserAction = makeAction(userOperations.archive)
export const unarchiveUserAction = makeAction(userOperations.unarchive)
export const destroyUserAction = makeAction(userOperations.destroy)
export const requestUserDeletionAction = makeAction(userOperations.requestDeletion)
export const withdrawUserDeletionRequestAction = makeAction(userOperations.withdrawDeletionRequest)
export const registerNewEmailAction = makeAction(userOperations.registerNewEmail)
export const registerUserAction = makeAction(userOperations.register)
export const updateUserProfileImageAction = makeAction(userOperations.updateProfileImage)
export const readPageOfImagesInProfileImageCollectionAction =
    makeAction(userOperations.imageCollection.readPageOfImagesInCollection)

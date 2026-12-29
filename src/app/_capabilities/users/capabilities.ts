import {
    archiveUserAction,
    connectStudentCardAction,
    createUserAction,
    disconnectStudentCardAction,
    readArchivedUserPageAction,
    readPageOfImagesInProfileImageCollectionAction,
    readUnarchivedUserPageAction,
    readUserPageAction,
    registerNewEmailAction,
    registerUserAction,
    unarchiveUserAction,
    updateUserAction,
    updateUserBioParagraphContentAction,
    updateUserLanguageAction,
    updateUserProfileAction,
    updateUserProfileImageAction,
    updateUserThemeAction,
    updateVevenMailAddressAction,
    updateVevenMailAddressForwardingAction,
} from './actions'
import { userContract } from '@/services/users/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const userCapabilities = defineCapabilities(userContract, {
    create: createUserAction,
    readPage: readUserPageAction,
    readUnarchivedPage: readUnarchivedUserPageAction,
    readArchivedPage: readArchivedUserPageAction,
    update: updateUserAction,
    updateProfile: updateUserProfileAction,
    updateTheme: updateUserThemeAction,
    updateLanguage: updateUserLanguageAction,
    vevenMailAddress: {
        update: updateVevenMailAddressAction,
        updateForwarding: updateVevenMailAddressForwardingAction,
    },
    updateBioParagraphContent: updateUserBioParagraphContentAction,
    connectStudentCard: connectStudentCardAction,
    disconnectStudentCard: disconnectStudentCardAction,
    archive: archiveUserAction,
    unarchive: unarchiveUserAction,
    registerNewEmail: registerNewEmailAction,
    register: registerUserAction,
    updateProfileImage: updateUserProfileImageAction,
    imageCollection: {
        readPageOfImagesInCollection: readPageOfImagesInProfileImageCollectionAction,
    },
})

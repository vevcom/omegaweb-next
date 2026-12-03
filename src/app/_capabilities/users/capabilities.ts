import {
    archiveUserAction,
    connectStudentCardAction,
    createUserAction,
    disconnectStudentCardAction,
    registerNewEmailAction,
    registerUserAction,
    unarchiveUserAction,
    updateUserAction,
    updateUserBioParagraphContentAction,
    updateUserProfileAction,
    updateUserThemeAction,
} from './actions'
import { userContract } from '@/services/users/contract'
import { updateVevenMailAddressAction, updateVevenMailAddressForwardingAction } from '@/services/users/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const userCapabilities = defineCapabilities(userContract, {
    create: createUserAction,
    update: updateUserAction,
    updateProfile: updateUserProfileAction,
    updateTheme: updateUserThemeAction,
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
})

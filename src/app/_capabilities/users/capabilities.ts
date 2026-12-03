import {
    archiveUserAction,
    connectStudentCardAction,
    disconnectStudentCardAction,
    registerNewEmailAction,
    unarchiveUserAction,
    updateUserBioParagraphContentAction,
} from './actions'
import { userContract } from '@/services/users/contract'
import { updateVevenMailAddressAction, updateVevenMailAddressForwardingAction } from '@/services/users/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const userCapabilities = defineCapabilities(userContract, {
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
})

'use server'
import { userOperations } from '@/services/users/operations'
import { makeAction } from '@/services/serverAction'

export const updateUserBioParagraphContentAction = makeAction(userOperations.updateBioParagraphContent)
export const connectStudentCardAction = makeAction(userOperations.connectStudentCard)
export const disconnectStudentCardAction = makeAction(userOperations.disconnectStudentCard)
export const archiveUserAction = makeAction(userOperations.archive)
export const unarchiveUserAction = makeAction(userOperations.unarchive)
export const registerNewEmailAction = makeAction(userOperations.registerNewEmail)

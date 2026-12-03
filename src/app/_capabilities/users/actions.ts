'use server'
import { userOperations } from '@/services/users/operations'
import { makeAction } from '@/services/serverAction'

export const updateUserBioParagraphContentAction = makeAction(userOperations.updateBioParagraphContent)

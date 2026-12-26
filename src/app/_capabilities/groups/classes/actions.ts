'use server'

import { makeAction } from '@/lib/capabilities/makeAction'
import { classOperations } from '@/services/groups/classes/operations'

export const changeClassOfUserAction = makeAction(classOperations.changeClassOfUser)
export const bumpClassesAction = makeAction(classOperations.bumpClasses)

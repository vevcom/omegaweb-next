'use server'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'
import { makeAction } from '@/services/serverAction'

export const updateDynamicImageCollectionRegularLevelVisibilityAction =
    makeAction(dynamicImageOperations.visibility.updateRegularLevel)
export const updateDynamicImageCollectionAdminLevelVisibilityAction =
    makeAction(dynamicImageOperations.visibility.updateAdminLevel)

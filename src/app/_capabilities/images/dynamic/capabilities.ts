import {
    updateDynamicImageCollectionAdminLevelVisibilityAction,
    updateDynamicImageCollectionRegularLevelVisibilityAction,
} from './actions'
import { dynamicImageContract } from '@/services/images/dynamic/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const dynamicImageCapabilities = defineCapabilities(dynamicImageContract, {
    visibility: {
        updateRegularLevel: updateDynamicImageCollectionRegularLevelVisibilityAction,
        updateAdminLevel: updateDynamicImageCollectionAdminLevelVisibilityAction,
    },
})

import { newsContract } from '@/services/news/contract'
import {
    readOldNewsPageAction,
    updateNewsAdminLevelVisibilityAction,
    updateNewsRegularLevelVisibilityAction,
} from '@/services/news/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const newsCapabilities = defineCapabilities(newsContract, {
    visibility: {
        updateRegularLevel: updateNewsRegularLevelVisibilityAction,
        updateAdminLevel: updateNewsAdminLevelVisibilityAction,
    },
    readOldPage: readOldNewsPageAction,
})

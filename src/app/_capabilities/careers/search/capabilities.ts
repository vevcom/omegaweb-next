import { careersSearchAllAction } from './actions'
import { careersSearchContract } from '@/services/careers/search/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const careersSearchCapabilities = defineCapabilities(careersSearchContract, {
    searchAll: careersSearchAllAction,
})

import { readVersionsPageAction } from './actions'
import { versionsContract } from '@/services/versions/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const versionsCapabilities = defineCapabilities(versionsContract, {
    readPage: readVersionsPageAction,
})

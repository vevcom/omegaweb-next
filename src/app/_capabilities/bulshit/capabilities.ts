import { createBulshitAction, readBulshitPageAction } from './actions'
import { bulshitContract } from '@/services/bulshit/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const bulshitCapabilities = defineCapabilities(bulshitContract, {
    create: createBulshitAction,
    readPage: readBulshitPageAction,
})

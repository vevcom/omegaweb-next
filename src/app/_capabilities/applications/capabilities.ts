import { createApplicationAction, destroyApplicationAction, updateApplicationAction } from './actions'
import { applicationContract } from '@/services/applications/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const applicationCapabilities = defineCapabilities(applicationContract, {
    create: createApplicationAction,
    update: updateApplicationAction,
    destroy: destroyApplicationAction,
})

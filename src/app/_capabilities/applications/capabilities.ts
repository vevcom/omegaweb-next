import {
    createApplicationAction,
    destroyApplicationAction,
    prioritizeApplicationsAction,
    updateApplicationAction,
} from './actions'
import { applicationContract } from '@/services/applications/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const applicationCapabilities = defineCapabilities(applicationContract, {
    create: createApplicationAction,
    update: updateApplicationAction,
    prioritize: prioritizeApplicationsAction,
    destroy: destroyApplicationAction,
})

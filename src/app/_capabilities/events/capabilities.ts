import { saveEventSetupAction } from './actions'
import { eventContract } from '@/services/events/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const eventCapabilities = defineCapabilities(eventContract, {
    saveSetup: saveEventSetupAction,
})

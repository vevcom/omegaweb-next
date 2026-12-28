import { createAppPushDeviceAction, destroyAppPushDeviceAction } from './actions'
import { appPushDeviceContract } from '@/services/notifications/appPushDevice/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const appPushDeviceCapabilities = defineCapabilities(appPushDeviceContract, {
    create: createAppPushDeviceAction,
    destroy: destroyAppPushDeviceAction,
})

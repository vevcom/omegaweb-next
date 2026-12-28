import {
    createManualNotificationChannelAction,
    createNotificationInManualChannelAction,
    destroyManualNotificationChannelAction,
    updateManualNotificationChannelAction,
    updateManualNotificationChannelVisibilityAction,
} from './actions'
import { manualNotificationChannelContract } from '@/services/notifications/channels/manual/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const manualNotificationChannelCapabilities = defineCapabilities(manualNotificationChannelContract, {
    create: createManualNotificationChannelAction,
    update: updateManualNotificationChannelAction,
    updateVisibility: updateManualNotificationChannelVisibilityAction,
    destroy: destroyManualNotificationChannelAction,
    createNotification: createNotificationInManualChannelAction,
})

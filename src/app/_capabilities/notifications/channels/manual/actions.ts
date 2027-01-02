'use server'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createManualNotificationChannelAction = makeAction(manualNotificationChannelOperations.create)
export const updateManualNotificationChannelAction = makeAction(manualNotificationChannelOperations.update)
export const updateManualNotificationChannelVisibilityAction = makeAction(
    manualNotificationChannelOperations.updateVisibility,
)
export const destroyManualNotificationChannelAction = makeAction(manualNotificationChannelOperations.destroy)
export const createNotificationInManualChannelAction = makeAction(manualNotificationChannelOperations.createNotification)

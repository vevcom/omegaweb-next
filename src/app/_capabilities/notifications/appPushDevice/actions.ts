'use server'
import { makeAction } from '@/lib/capabilities/makeAction'
import { appPushDeviceOperations } from '@/services/notifications/appPushDevice/operations'

export const createAppPushDeviceAction = makeAction(appPushDeviceOperations.create)
export const destroyAppPushDeviceAction = makeAction(appPushDeviceOperations.destroy)

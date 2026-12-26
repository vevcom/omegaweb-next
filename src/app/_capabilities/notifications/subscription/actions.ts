'use server'
import { makeAction } from '@/lib/capabilities/makeAction'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'

export const updateNotificationSubscriptionAction = makeAction(notificationSubscriptionOperations.update)

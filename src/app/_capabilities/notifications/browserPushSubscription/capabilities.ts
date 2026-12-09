import { createBrowserPushSubscriptionAction, destroyBrowserPushSubscriptionAction } from './actions'
import { browserPushSubscriptionContract } from '@/services/notifications/browserPushSubscription/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const browserPushSubscriptionCapabilities = defineCapabilities(browserPushSubscriptionContract, {
    create: createBrowserPushSubscriptionAction,
    destroy: destroyBrowserPushSubscriptionAction,
})

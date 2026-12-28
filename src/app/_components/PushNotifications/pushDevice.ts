import { readAppPushStatus, removeAppPushDevice, turnOnAppPush } from './appPushDevice'
import { readBrowserPushStatus, removeBrowserPushSubscription, turnOnBrowserPush } from './browserPushSubscription'
import { isInApp } from '@/components/NativeApp/phonePlugins'
import type { AppPushStatus } from './appPushDevice'
import type { BrowserPushStatus } from './browserPushSubscription'
import type { ActionError } from '@/services/actionTypes'
import type { AppPlatform } from '@/prisma-generated-pn-types'
import type { SiteName } from '@/lib/sites/site'

export type PushStatus = BrowserPushStatus | AppPushStatus

type TurnOnArgs = {
    userId: number,
    site: SiteName,
    vapidPublicKey: string | null,
}
type ReadArgs = TurnOnArgs & {
    /** The platforms whose apps the server can push to. */
    appPlatforms: AppPlatform[],
}

/** Whether push notifications are on for the browser or the app this runs in, or what keeps them off. */
export function readPushStatus({ userId, site, vapidPublicKey, appPlatforms }: ReadArgs): Promise<PushStatus> {
    return isInApp() ? readAppPushStatus(userId, site, appPlatforms) : readBrowserPushStatus(userId, vapidPublicKey)
}

export function turnOnPush({ userId, site, vapidPublicKey }: TurnOnArgs): Promise<PushStatus | ActionError> {
    return isInApp() ? turnOnAppPush(userId, site) : turnOnBrowserPush(userId, vapidPublicKey)
}

/** Signing out calls this first, while the session can still remove the device on the server. */
export function removePushDevice() {
    return isInApp() ? removeAppPushDevice() : removeBrowserPushSubscription()
}

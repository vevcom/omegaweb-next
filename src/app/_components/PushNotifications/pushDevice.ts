import { removeAppPushDevice } from './appPushDevice'
import { removeBrowserPushSubscription } from './browserPushSubscription'
import { isInApp } from '@/components/NativeApp/phonePlugins'

/**
 * Turns push notifications off for the browser or the app this runs in. Signing out calls it first,
 * while the session can still remove the device on the server.
 */
export function removePushDevice() {
    return isInApp() ? removeAppPushDevice() : removeBrowserPushSubscription()
}

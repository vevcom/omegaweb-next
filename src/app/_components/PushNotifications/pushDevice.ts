import { removeAppPushDevice } from './appPushDevice'
import { removeBrowserPushSubscription } from './browserPushSubscription'

/**
 * Turns push notifications off for the browser or the app this runs in. Signing out calls it first,
 * while the session can still remove the device on the server.
 */
export function removePushDevice() {
    return 'Capacitor' in window ? removeAppPushDevice() : removeBrowserPushSubscription()
}

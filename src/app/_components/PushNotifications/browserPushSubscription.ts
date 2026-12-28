import {
    createBrowserPushSubscriptionAction,
    destroyBrowserPushSubscriptionAction,
} from '@/capabilities/notifications/browserPushSubscription/actions'
import type { ActionError } from '@/services/actionTypes'

export type BrowserPushStatus = 'unsupported' | 'needsHomeScreen' | 'notConfigured' | 'blocked' | 'off' | 'on'

export async function readBrowserPushStatus(userId: number, vapidPublicKey: string | null): Promise<BrowserPushStatus> {
    const support = readPushSupport()
    if (support !== 'supported') return support
    if (!vapidPublicKey) return 'notConfigured'
    if (Notification.permission === 'denied') return 'blocked'

    const subscription = await readBrowserPushSubscription()
    if (!subscription) return 'off'
    if (!usesServerKey(subscription, vapidPublicKey)) {
        await subscription.unsubscribe()
        return 'off'
    }

    const saved = await saveBrowserPushSubscription(userId, subscription)
    return saved.success ? 'on' : 'off'
}

export async function turnOnBrowserPush(
    userId: number,
    vapidPublicKey: string | null,
): Promise<BrowserPushStatus | ActionError> {
    if (!vapidPublicKey) return 'notConfigured'
    const permission = await Notification.requestPermission()
    if (permission === 'denied') return 'blocked'
    if (permission !== 'granted') return 'off'

    const result = await subscribeBrowser(userId, vapidPublicKey)
    return result.success ? 'on' : result
}

export async function removeBrowserPushSubscription() {
    const subscription = await readBrowserPushSubscription()
    if (!subscription) return

    await destroyBrowserPushSubscriptionAction({ params: { pushServiceUrl: subscription.endpoint } })
    await subscription.unsubscribe()
}

type PushSupport = 'supported' | 'needsHomeScreen' | 'unsupported'

/** iPhones and iPads only offer push to sites that are added to the home screen. */
function readPushSupport(): PushSupport {
    if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
        return 'supported'
    }
    const appleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent)
        || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
    const installed = window.matchMedia('(display-mode: standalone)').matches
    return appleMobile && !installed ? 'needsHomeScreen' : 'unsupported'
}

async function readBrowserPushSubscription() {
    if (readPushSupport() !== 'supported') return null
    const registration = await navigator.serviceWorker.getRegistration()
    return registration ? await registration.pushManager.getSubscription() : null
}

function usesServerKey(subscription: PushSubscription, vapidPublicKey: string) {
    const key = subscription.options.applicationServerKey
    return key !== null && base64Url(new Uint8Array(key)) === vapidPublicKey
}

function saveBrowserPushSubscription(userId: number, subscription: PushSubscription) {
    const { keys } = subscription.toJSON()
    return createBrowserPushSubscriptionAction({ params: { userId } }, {
        data: {
            pushServiceUrl: subscription.endpoint,
            publicKey: keys?.p256dh ?? '',
            authSecret: keys?.auth ?? '',
        },
    })
}

/** A subscription the server refuses is removed from the browser again. */
async function subscribeBrowser(userId: number, vapidPublicKey: string) {
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: fromBase64Url(vapidPublicKey),
    })
    const result = await saveBrowserPushSubscription(userId, subscription)
    if (!result.success) {
        await subscription.unsubscribe()
    }
    return result
}

function fromBase64Url(text: string) {
    const base64 = text.replace(/-/g, '+').replace(/_/g, '/')
    return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), character =>
        character.charCodeAt(0)
    )
}

function base64Url(bytes: Uint8Array) {
    return btoa(String.fromCharCode(...Array.from(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

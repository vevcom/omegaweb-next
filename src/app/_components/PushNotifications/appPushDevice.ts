import {
    createAppPushDeviceAction,
    destroyAppPushDeviceAction,
} from '@/capabilities/notifications/appPushDevice/actions'
import { loadPlugin } from '@/components/NativeApp/phonePlugins'
import { AppPlatform } from '@/prisma-generated-pn-types'
import { z } from 'zod'
import type { SiteName } from '@/lib/sites/site'
import type { ActionError } from '@/services/actionTypes'
import type { PluginListenerHandle } from '@capacitor/core'

export type AppPushStatus = 'notConfigured' | 'appTooOld' | 'blockedInApp' | 'off' | 'on'

/** Whose the push notifications of this app are, and the token they come by. */
const savedDeviceSchema = z.object({ userId: z.number(), token: z.string() })
const storageKey = 'appPushDevice'

const registrationTimeoutMs = 20 * 1000

/** A logout waits for these, or it would leave the token behind. */
const savesUnderWay = new Set<Promise<unknown>>()
let timesRemoved = 0

/**
 * An app that has push notifications on is saved again for this user, since whoever signed in in it
 * last may have been someone else.
 */
export async function readAppPushStatus(userId: number, site: SiteName, platforms: AppPlatform[]): Promise<AppPushStatus> {
    const { platform, PushNotifications } = await loadPushNotifications()
    if (!platforms.includes(platform)) return 'notConfigured'
    if (!PushNotifications) return 'appTooOld'

    const { receive } = await PushNotifications.checkPermissions()
    if (receive === 'denied') return 'blockedInApp'
    const saved = savedDevice()
    if (receive !== 'granted' || !saved) return 'off'

    const result = await waitedFor(saveDevice({ userId, site, platform, token: saved.token }))
    return result.success ? 'on' : 'off'
}

/** Asks for the phone's permission, which it shows a question for the first time only. */
export async function turnOnAppPush(userId: number, site: SiteName): Promise<AppPushStatus | ActionError> {
    const timesRemovedBefore = timesRemoved
    const { platform, PushNotifications } = await loadPushNotifications()
    if (!PushNotifications) return 'appTooOld'

    const { receive } = await PushNotifications.requestPermissions()
    if (receive === 'denied') return 'blockedInApp'
    if (receive !== 'granted') return 'off'

    const token = await readToken(PushNotifications)
    // A logout waits neither for the permission nor for the token, which can take long.
    const loggedOut = timesRemoved !== timesRemovedBefore
    const result = loggedOut ? null : await waitedFor(saveDevice({ userId, site, platform, token }))
    if (result?.success) return 'on'
    await PushNotifications.unregister()
    return result ?? 'off'
}

/**
 * Saves each new token Apple or Google gives an app that has push notifications on, and asks for the one it has now.
 * The listeners are never removed: Android holds on to what no one listens for, so a token from before they were
 * turned off would otherwise be the first that turning them on again got.
 */
export async function keepAppPushTokenSaved(site: SiteName) {
    const { platform, PushNotifications } = await loadPushNotifications()
    if (!PushNotifications) return
    await Promise.all([
        PushNotifications.addListener('registration', ({ value: token }) => {
            const saved = savedDevice()
            if (saved && saved.token !== token) {
                waitedFor(replaceToken(saved, { site, platform, token })).catch(() => {})
            }
        }),
        PushNotifications.addListener('registrationError', () => {}),
    ])
    if (!savedDevice()) return
    const { receive } = await PushNotifications.checkPermissions()
    if (receive === 'granted') await PushNotifications.register()
}

export async function removeAppPushDevice() {
    timesRemoved++
    await Promise.allSettled(savesUnderWay)
    const saved = savedDevice()
    if (!saved) return

    // First, so a new token that comes meanwhile is not saved.
    localStorage.removeItem(storageKey)
    // Without the server the phone alone turns them off.
    await destroyAppPushDeviceAction({ params: { token: saved.token } }).catch(() => undefined)
    const { PushNotifications } = await loadPushNotifications()
    await PushNotifications?.unregister()
}

function waitedFor<Result>(work: Promise<Result>): Promise<Result> {
    savesUnderWay.add(work)
    return work.finally(() => savesUnderWay.delete(work))
}

async function loadPushNotifications() {
    const [{ Capacitor }, plugin] = await Promise.all([import('@capacitor/core'), loadPlugin('PushNotifications')])
    return {
        platform: Capacitor.getPlatform() === 'ios' ? AppPlatform.IOS : AppPlatform.ANDROID,
        // Null in an app from before it had the plugin, and in an Android app built without Firebase.
        PushNotifications: plugin?.PushNotifications ?? null,
    }
}

type PushNotifications = NonNullable<Awaited<ReturnType<typeof loadPushNotifications>>['PushNotifications']>

/** The plugin tells the token by an event, and says nothing at all on a phone that does not reach Apple or Google. */
async function readToken(PushNotifications: PushNotifications): Promise<string> {
    const listeners: PluginListenerHandle[] = []
    let timeout: ReturnType<typeof setTimeout> | undefined
    try {
        return await new Promise<string>((resolve, reject) => {
            timeout = setTimeout(() => reject(new Error('The phone gave no token')), registrationTimeoutMs)
            Promise.all([
                PushNotifications.addListener('registration', ({ value }) => resolve(value)),
                PushNotifications.addListener('registrationError', ({ error }) => reject(new Error(error))),
            ]).then(added => {
                listeners.push(...added)
                return PushNotifications.register()
            }).catch(reject)
        })
    } finally {
        clearTimeout(timeout)
        await Promise.all(listeners.map(listener => listener.remove()))
    }
}

type AppOnPhone = { site: SiteName, platform: AppPlatform, token: string }

/** The token before goes too, or a phone it still reached would get pushes after a logout. */
async function replaceToken(saved: z.infer<typeof savedDeviceSchema>, data: AppOnPhone) {
    const result = await saveDevice({ userId: saved.userId, ...data })
    if (result.success) await destroyAppPushDeviceAction({ params: { token: saved.token } })
}

async function saveDevice({ userId, ...data }: AppOnPhone & { userId: number }) {
    const result = await createAppPushDeviceAction({ params: { userId } }, { data })
    if (result.success) localStorage.setItem(storageKey, JSON.stringify({ userId, token: data.token }))
    return result
}

function savedDevice() {
    try {
        return savedDeviceSchema.parse(JSON.parse(localStorage.getItem(storageKey) ?? ''))
    } catch {
        return null
    }
}

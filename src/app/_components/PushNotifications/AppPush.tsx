'use client'

import { keepAppPushTokenSaved } from './appPushDevice'
import { DomainContext } from '@/lib/sites/context'
import { pageOfPush } from '@/lib/nativeApp/openedLink'
import { useEffect } from 'react'
import { z } from 'zod'

/** What the server sends along with a push, see lib/appPush. */
const tappedPushSchema = z.object({ url: z.string() })

/** In an app, goes to the page of a push notification that was tapped, and keeps the token pushes come by up to date. */
export default function AppPush() {
    useEffect(() => {
        if (!('Capacitor' in window)) return
        // Never removed, for the reason OpenedLinks gives.
        listenForTaps().catch(() => {})
        keepAppPushTokenSaved(currentContext().hostSite().name).catch(() => {})
    }, [])

    return null
}

async function listenForTaps() {
    const [{ Capacitor }, { PushNotifications }] = await Promise.all([
        import('@capacitor/core'),
        import('@capacitor/push-notifications'),
    ])
    if (!Capacitor.isPluginAvailable('PushNotifications')) return
    await PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
        const tapped = tappedPushSchema.safeParse(notification.data)
        if (!tapped.success) return
        const page = pageOfPush(tapped.data.url, currentContext(), window.location.origin)
        if (page) window.location.href = page
    })
}

function currentContext() {
    return DomainContext.fromBrowser(window.location.host, window.location.pathname)
}

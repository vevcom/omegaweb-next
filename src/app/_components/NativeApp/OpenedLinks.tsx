'use client'

import { pageOfOpenedLink } from '@/lib/nativeApp/openedLink'
import { useEffect } from 'react'

/** In an app, goes to the page of a link to the site that was followed elsewhere on the phone and opened the app. */
export default function OpenedLinks() {
    useEffect(() => {
        if (!('Capacitor' in window)) return
        // Never removed, as this is on every page. The phone hands the link that started the app to the first
        // listener alone, which in development would be the one React mounts and takes away at once.
        listenForLinks().catch(() => {})
    }, [])

    return null
}

async function listenForLinks() {
    const [{ Capacitor }, { App }] = await Promise.all([import('@capacitor/core'), import('@capacitor/app')])
    if (!Capacitor.isPluginAvailable('App')) return
    await App.addListener('appUrlOpen', ({ url }) => {
        const page = pageOfOpenedLink(url, window.location.origin)
        if (page) window.location.href = page
    })
}

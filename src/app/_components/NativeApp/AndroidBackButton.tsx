'use client'

import { useEffect } from 'react'

/** In an Android app, the phone's back button goes a page back, and leaves the app from the first page. */
export default function AndroidBackButton() {
    useEffect(() => {
        if (!('Capacitor' in window)) return undefined
        // Without a listener Capacitor itself goes a page back, and does nothing on the first page.
        const listener = listenForBack().catch(() => null)
        return () => {
            listener.then(handle => handle?.remove()).catch(() => {})
        }
    }, [])

    return null
}

async function listenForBack() {
    const [{ Capacitor }, { App }] = await Promise.all([import('@capacitor/core'), import('@capacitor/app')])
    if (Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('App')) return null
    return App.addListener('backButton', ({ canGoBack }) => {
        if (canGoBack) window.history.back()
        else App.minimizeApp().catch(() => {})
    })
}

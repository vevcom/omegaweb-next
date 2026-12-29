'use client'

import { loadPlugin } from './phonePlugins'
import { useEffect } from 'react'

/** In an Android app, the phone's back button goes a page back, and leaves the app from the first page. */
export default function AndroidBackButton() {
    useEffect(() => {
        // Without a listener Capacitor itself goes a page back, and does nothing on the first page.
        const listener = listenForBack().catch(() => null)
        return () => {
            listener.then(handle => handle?.remove()).catch(() => {})
        }
    }, [])

    return null
}

async function listenForBack() {
    const plugin = await loadPlugin('App')
    if (!plugin) return null
    const { Capacitor } = await import('@capacitor/core')
    if (Capacitor.getPlatform() !== 'android') return null
    const { App } = plugin
    return App.addListener('backButton', ({ canGoBack }) => {
        if (canGoBack) window.history.back()
        else App.minimizeApp().catch(() => {})
    })
}

'use client'

import { useEffect } from 'react'

/**
 * In an app, opens a link to an uploaded file in a tab of the phone's browser, where it can be read, saved and
 * shared. Capacitor's web view does not download, and would on an iPhone show the file in place of the page.
 */
export default function StoreFileLinks() {
    useEffect(() => {
        if (!('Capacitor' in window)) return undefined
        const stopped = new AbortController()
        listenForClicks(stopped.signal).catch(() => {})
        return () => stopped.abort()
    }, [])

    return null
}

async function listenForClicks(signal: AbortSignal) {
    const [{ Capacitor }, { Browser }] = await Promise.all([import('@capacitor/core'), import('@capacitor/browser')])
    if (!Capacitor.isPluginAvailable('Browser')) return
    document.addEventListener('click', event => {
        const link = event.target instanceof Element ? event.target.closest('a') : null
        if (link?.origin !== window.location.origin || !link.pathname.startsWith('/store/')) return
        event.preventDefault()
        Browser.open({ url: link.href }).catch(() => {})
    // Before the link's own handler: one with the site's full address is Next's, which would go to the file as to a page.
    }, { capture: true, signal })
}

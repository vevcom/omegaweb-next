'use client'
import SiteLink from '@/components/SiteLink/SiteLink'
import { ssoCallbackOfAppUrl } from '@/auth/sso/appReturn'
import { useEffect, useRef, useState } from 'react'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    /** The auth domain's page the tab opens. */
    authorizeUrl: string,
    /** The app's own address, which the auth domain sends the code to. */
    redirectUri: string,
    /** Starts the sign in anew. */
    again: AppHref,
}

/**
 * Opens the sign in in a tab of the phone's browser. The phone hands the app the address the tab ends at,
 * and the web view, which has the cookie the sign in started with, takes the code in it to the site's callback.
 */
export default function AppLogin({ authorizeUrl, redirectUri, again }: PropTypes) {
    const opened = useRef(false)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        const listener = listenForReturn({ authorizeUrl, redirectUri })
        listener.then(() => {
            if (opened.current) return undefined
            opened.current = true
            return openTab(authorizeUrl)
        }).catch(() => setFailed(true))
        return () => {
            listener.then(handle => handle.remove()).catch(() => {})
        }
    }, [authorizeUrl, redirectUri])

    return <>
        <p role="status">
            {failed
                ? 'Appen fikk ikke åpnet innloggingen. Sjekk at appen er oppdatert.'
                : 'Logg inn i vinduet som åpner seg.'}
        </p>
        <SiteLink href={again}>Åpne innloggingen på nytt</SiteLink>
    </>
}

async function listenForReturn(signIn: Pick<PropTypes, 'authorizeUrl' | 'redirectUri'>) {
    if (!('Capacitor' in window)) throw new Error('This is no app')
    const [{ App }, { Browser }] = await Promise.all([import('@capacitor/app'), import('@capacitor/browser')])
    return App.addListener('appUrlOpen', ({ url }) => {
        const callback = ssoCallbackOfAppUrl(url, signIn)
        if (!callback) return
        // The tab may have closed itself already, which is refused.
        Browser.close().catch(() => {})
        // In place of this page, so going back does not open the sign in again.
        window.location.replace(callback)
    })
}

async function openTab(url: string) {
    const [{ Capacitor }, { Browser }] = await Promise.all([import('@capacitor/core'), import('@capacitor/browser')])
    if (!Capacitor.isPluginAvailable('Browser')) throw new Error('The app has no browser to open')
    await Browser.open({ url })
}

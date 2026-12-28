'use client'
import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import { isInApp } from '@/components/NativeApp/phonePlugins'
import { removeBrowserPushSubscription } from '@/components/PushNotifications/browserPushSubscription'
import Button from '@/components/UI/Button'
import useDomainContext from '@/hooks/useDomainContext'
import { DomainContext } from '@/lib/sites/context'
import { createActionError } from '@/services/actionError'
import { oidcPaths } from '@/services/auth/oidc/constants'
import { signOut } from 'next-auth/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppHref } from '@/lib/sites/href'

/**
 * Logs out on arrival and sends the browser on to `callbackUrl`, an app path, on the domain it is
 * on. The session here ends first, then the one on the auth domain, which would otherwise sign the
 * visitor straight back in at the next login; the auth domain sends the browser on. The site's app
 * stays on the site. A visitor whose session here could not be ended stays, is told so, and can try again.
 */
export default function LogOut({ callbackUrl: callbackAppPath }: { callbackUrl: AppHref }) {
    const loggingOut = useRef(false)
    const [failed, setFailed] = useState(false)
    const callbackUrl = useDomainContext().resolveHref(callbackAppPath)

    const logOut = useCallback(() => {
        if (loggingOut.current) return
        loggingOut.current = true

        void removeBrowserPushSubscription()
            .catch(() => undefined)
            .then(() => signOut({ redirect: false }))
            .then(() => {
                // The auth domain's session is in the tab it signed in in, out of the web view's reach.
                if (isInApp()) {
                    window.location.href = callbackUrl
                    return
                }
                const endSession = new URL(oidcPaths.endSession, DomainContext.authOrigin())
                endSession.searchParams.set('post_logout_redirect_uri', new URL(callbackUrl, window.location.origin).href)
                window.location.href = endSession.href
            })
            .catch(() => {
                loggingOut.current = false
                setFailed(true)
            })
    }, [callbackUrl])

    useEffect(logOut, [logOut])

    function tryAgain() {
        setFailed(false)
        logOut()
    }

    if (!failed) return <>Logger ut...</>
    return <div role="alert">
        <p><ActionErrorMessage failed={createActionError('UNKNOWN ERROR')} /></p>
        <Button onClick={tryAgain}>Prøv å logge ut igjen</Button>
    </div>
}

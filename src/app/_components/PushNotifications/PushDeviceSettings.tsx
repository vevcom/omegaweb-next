'use client'

import {
    readBrowserPushSubscription,
    readPushSupport,
    removeBrowserPushSubscription,
    saveBrowserPushSubscription,
    subscribeBrowser,
    usesServerKey,
} from './browserPushSubscription'
import { texts } from './texts'
import { usePickText } from '#pickText'
import Button from '@/components/UI/Button'
import { actionErrorText } from '@/services/actionError'
import { useEffect, useState } from 'react'

type Status = 'loading' | 'unsupported' | 'needsHomeScreen' | 'notConfigured' | 'blocked' | 'off' | 'on'

async function readStatus(userId: number, vapidPublicKey: string | null): Promise<Status> {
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

/**
 * Turns push notifications on or off for the browser it is shown in. A browser already subscribed
 * is saved again for this user, since whoever signed in on it last may have been someone else.
 */
export default function PushDeviceSettings({ userId, vapidPublicKey }: {
    userId: number,
    vapidPublicKey: string | null,
}) {
    const pickText = usePickText()
    const [status, setStatus] = useState<Status>('loading')
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        readStatus(userId, vapidPublicKey).then(setStatus).catch(() => setStatus('unsupported'))
    }, [userId, vapidPublicKey])

    async function enable() {
        if (!vapidPublicKey) return
        setPending(true)
        setError(null)
        try {
            const permission = await Notification.requestPermission()
            if (permission === 'denied') {
                setStatus('blocked')
                return
            }
            if (permission !== 'granted') return

            const result = await subscribeBrowser(userId, vapidPublicKey)
            if (result.success) {
                setStatus('on')
            } else {
                setError(actionErrorText(result, pickText))
            }
        } catch {
            setError('Nettleseren kunne ikke skru på push-varsler. Prøv igjen.')
        } finally {
            setPending(false)
        }
    }

    async function disable() {
        setPending(true)
        setError(null)
        try {
            await removeBrowserPushSubscription()
            setStatus('off')
        } catch {
            setError(pickText(texts.couldNotTurnOff))
        } finally {
            setPending(false)
        }
    }

    return <section className="
        mb-4 py-2 px-3 rounded-round bg-base-200
        [&_h3]:mt-0
        [&_p]:max-w-[60ch]
        [&_ol]:max-w-[60ch] [&_ol]:pl-[1.5em]
    ">
        <h3>{pickText(texts.onThisDevice)}</h3>

        {status === 'unsupported' && <p>{pickText(texts.isUnsupported)}</p>}

        {status === 'needsHomeScreen' && <>
            <p>{pickText(texts.needsHomeScreen)}</p>
            <ol>
                <li>{pickText(texts.openInSafari)}</li>
                <li>{pickText(texts.addToHomeScreen)}</li>
                <li>{pickText(texts.openFromHomeScreen)}</li>
            </ol>
        </>}

        {status === 'notConfigured' && <p>{pickText(texts.isNotConfigured)}</p>}

        {status === 'blocked' && <p>
            {pickText(texts.isBlocked)}
        </p>}

        {status === 'off' && <>
            <p>{pickText(texts.whyTurnOn)}</p>
            <Button onClick={enable} disabled={pending}>{texts.turnOn}</Button>
        </>}

        {status === 'on' && <>
            <p>{pickText(texts.areOn)}</p>
            <Button color="neutral" onClick={disable} disabled={pending}>{texts.turnOffHere}</Button>
        </>}

        {error && <p className="text-error">{error}</p>}
    </section>
}

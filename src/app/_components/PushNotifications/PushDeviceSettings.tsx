'use client'

import { readAppPushStatus, turnOnAppPush } from './appPushDevice'
import { removePushDevice } from './pushDevice'
import {
    readBrowserPushSubscription,
    readPushSupport,
    saveBrowserPushSubscription,
    subscribeBrowser,
    usesServerKey,
} from './browserPushSubscription'
import { isInApp } from '@/components/NativeApp/phonePlugins'
import Button from '@/components/UI/Button'
import useDomainContext from '@/hooks/useDomainContext'
import { actionErrorText } from '@/services/actionError'
import { useEffect, useState } from 'react'
import type { AppPushStatus } from './appPushDevice'
import type { ActionError } from '@/services/actionTypes'
import type { AppPlatform } from '@/prisma-generated-pn-types'

type BrowserStatus = 'unsupported' | 'needsHomeScreen' | 'notConfigured' | 'blocked' | 'off' | 'on'
type Status = 'loading' | BrowserStatus | AppPushStatus

async function readBrowserStatus(userId: number, vapidPublicKey: string | null): Promise<BrowserStatus> {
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

async function turnOnBrowserPush(userId: number, vapidPublicKey: string): Promise<BrowserStatus | ActionError> {
    const permission = await Notification.requestPermission()
    if (permission === 'denied') return 'blocked'
    if (permission !== 'granted') return 'off'

    const result = await subscribeBrowser(userId, vapidPublicKey)
    return result.success ? 'on' : result
}

/**
 * Turns push notifications on or off for the browser or the app it is shown in. One already on
 * is saved again for this user, since whoever signed in on it last may have been someone else.
 */
export default function PushDeviceSettings({ userId, vapidPublicKey, appPlatforms }: {
    userId: number,
    vapidPublicKey: string | null,
    /** The platforms whose apps the server can push to. */
    appPlatforms: AppPlatform[],
}) {
    const site = useDomainContext().hostSite().name
    const [status, setStatus] = useState<Status>('loading')
    // As first given, since a page rendered anew brings an equal list that is not the same one.
    const [platforms] = useState(appPlatforms)
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        const reading = isInApp()
            ? readAppPushStatus(userId, site, platforms)
            : readBrowserStatus(userId, vapidPublicKey)
        reading.then(setStatus).catch(() => setStatus('unsupported'))
    }, [userId, vapidPublicKey, site, platforms])

    async function enable() {
        setPending(true)
        setError(null)
        try {
            const result = isInApp()
                ? await turnOnAppPush(userId, site)
                : await turnOnBrowserPush(userId, vapidPublicKey ?? '')
            if (typeof result === 'string') {
                setStatus(result)
            } else {
                setError(actionErrorText(result))
            }
        } catch {
            setError('Kunne ikke skru på push-varsler. Prøv igjen.')
        } finally {
            setPending(false)
        }
    }

    async function disable() {
        setPending(true)
        setError(null)
        try {
            await removePushDevice()
            setStatus('off')
        } catch {
            setError('Kunne ikke skru av push-varsler. Prøv igjen.')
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
        <h3>Push-varsler på denne enheten</h3>

        {status === 'unsupported' && <p>
            Denne nettleseren støtter ikke push-varsler. Bruk en nyere versjon av Chrome, Firefox, Edge eller
            Safari for å få dem.
        </p>}

        {status === 'needsHomeScreen' && <>
            <p>På iPhone og iPad får du bare push-varsler når Omega er lagt til på Hjem-skjermen:</p>
            <ol>
                <li>Åpne denne siden i Safari.</li>
                <li>Trykk på Del-knappen og velg «Legg til på Hjem-skjerm».</li>
                <li>Åpne Omega fra ikonet på Hjem-skjermen, logg inn og kom tilbake hit.</li>
            </ol>
        </>}

        {status === 'notConfigured' && <p>Push-varsler er ikke satt opp på denne serveren ennå.</p>}

        {status === 'blocked' && <p>
            Du har blokkert varsler fra denne siden. Tillat varsler i nettleserens innstillinger for nettstedet,
            som du ofte finner ved hengelåsen i adressefeltet, og last siden på nytt. På iPhone og iPad finner
            du det under Innstillinger, Varslinger og Omega.
        </p>}

        {status === 'blockedInApp' && <p>
            Du har blokkert varsler fra appen. Tillat dem i telefonens innstillinger, og åpne denne siden på nytt.
        </p>}

        {status === 'appTooOld' && <p>
            Denne utgaven av appen kan ikke få push-varsler. Se etter en oppdatering der du lastet den ned.
        </p>}

        {status === 'off' && <>
            <p>
                Skru på push-varsler for å få varslene rett på denne enheten, også når siden er lukket. Det
                skrus på for én enhet om gangen, så gjør det på hver mobil og datamaskin du vil ha dem på.
            </p>
            <Button onClick={enable} disabled={pending}>Skru på push-varsler</Button>
        </>}

        {status === 'on' && <>
            <p>
                Push-varsler er på for denne enheten. Du får dem fra kanalene som har Push-varsel huket av i
                tabellen under. Logger du ut, skrus de av på denne enheten.
            </p>
            <Button color="neutral" onClick={disable} disabled={pending}>Skru av på denne enheten</Button>
        </>}

        {error && <p className="text-error">{error}</p>}
    </section>
}

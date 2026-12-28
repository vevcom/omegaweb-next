'use client'

import { readPushStatus, removePushDevice, turnOnPush } from './pushDevice'
import Button from '@/components/UI/Button'
import useDomainContext from '@/hooks/useDomainContext'
import { actionErrorText } from '@/services/actionError'
import { useEffect, useEffectEvent, useState } from 'react'
import type { PushStatus } from './pushDevice'
import type { AppPlatform } from '@/prisma-generated-pn-types'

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
    const [status, setStatus] = useState<PushStatus | 'loading'>('loading')
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const readStatus = useEffectEvent(() => readPushStatus({ userId, site, vapidPublicKey, appPlatforms }))
    useEffect(() => {
        readStatus().then(setStatus).catch(() => setStatus('unsupported'))
    // Without the platforms, since a page rendered anew brings an equal list that is not the same one.
    }, [userId, site, vapidPublicKey])

    async function enable() {
        setPending(true)
        setError(null)
        try {
            const result = await turnOnPush({ userId, site, vapidPublicKey })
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

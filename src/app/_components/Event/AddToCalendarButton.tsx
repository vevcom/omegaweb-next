'use client'

import { addressOfPage } from '@/components/NativeApp/addressOfPage'
import { useHasPlugin } from '@/components/NativeApp/useHasPlugin'
import Button from '@/UI/Button'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCalendarPlus } from '@fortawesome/free-solid-svg-icons'
import { useState } from 'react'

type PropTypes = {
    event: { name: string, location: string | null, eventStart: Date, eventEnd: Date },
}

/** In an app, a button that opens the calendar's own form with the event filled in. Nothing in a browser. */
export default function AddToCalendarButton({ event }: PropTypes) {
    const [failed, setFailed] = useState(false)
    if (!useHasPlugin('CapacitorCalendar')) return null

    const add = async () => {
        setFailed(false)
        try {
            const { CapacitorCalendar } = await import('@ebarooni/capacitor-calendar')
            await CapacitorCalendar.createEventWithPrompt({
                title: event.name,
                location: event.location ?? undefined,
                startDate: event.eventStart.getTime(),
                endDate: event.eventEnd.getTime(),
                description: addressOfPage(),
            })
        } catch {
            setFailed(true)
        }
    }

    return <>
        <Button color="neutral" onClick={() => void add()}>
            <FontAwesomeIcon icon={faCalendarPlus} /> Legg i kalenderen
        </Button>
        {failed && <p role="alert" className="order-last m-0 basis-full text-error">Fikk ikke åpnet kalenderen</p>}
    </>
}

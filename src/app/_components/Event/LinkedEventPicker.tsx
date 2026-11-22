'use client'
import Button from '@/components/UI/Button'
import PickedValue from '@/components/UI/PickedValue'
import PopUp from '@/components/PopUp/PopUp'
import { PopUpContext } from '@/contexts/PopUp'
import { displayDate } from '@/lib/dates/displayDate'
import { useContext, useId } from 'react'
import type { LinkableEvent, LinkedEvent } from '@/services/events/types'

export type LinkedEventPickerProps = {
    /** The event linked as it is saved, or null for none and for one the viewer may not see. */
    saved: LinkedEvent | null,
    /** The events that may be picked: those the viewer administrates with nothing linked to them yet. */
    linkable: LinkableEvent[],
}

/**
 * The event picked to link to, with a button that opens those that may be in a pop-up, which a pick
 * closes, and one that takes the link away. It holds no pick: `picked` is the event's id, null for
 * none, or undefined while the link is left as it is saved, so that one the viewer may not see,
 * which they are shown as none, is kept.
 */
export default function LinkedEventPicker({ label, picked, saved, linkable, onPick }: LinkedEventPickerProps & {
    label: string,
    picked: number | null | undefined,
    onPick: (eventId: number | null | undefined) => void,
}) {
    const popUpKey = useId()
    const popUp = useContext(PopUpContext)
    const shown = picked === undefined ? saved : linkable.find(event => event.id === picked) ?? null
    const pick = (eventId: number | null) => onPick(eventId === (saved?.id ?? null) ? undefined : eventId)

    return <PickedValue label={label} value={shown?.name ?? null} empty="Ingen">
        <div className="flex gap-4">
            <PopUp
                popUpKey={popUpKey}
                customShowButton={open => (
                    <Button type="button" variant="text" onClick={open}>{shown ? 'Bytt' : 'Velg'}</Button>
                )}
            >
                <div className="flex flex-col gap-2 w-[min(80vw,40rem)] max-h-[70svh] overflow-y-auto">
                    <h3 className="m-0">Velg {label.toLowerCase()}</h3>
                    {linkable.length === 0 && <p className="m-0 text-base-content/80">
                        Ingen kommende du administrerer er ledige.
                    </p>}
                    {linkable.map(event => <Button
                        key={event.id}
                        type="button"
                        variant="text"
                        className="flex flex-col items-start text-left"
                        onClick={() => {
                            pick(event.id)
                            popUp?.remove(popUpKey)
                        }}
                    >
                        <span>{event.name}</span>
                        <span className="text-s text-base-content/80">
                            {[
                                displayDate(event.eventStart, false),
                                event.company?.name,
                                event.published ? null : 'utkast',
                            ].filter(Boolean).join(', ')}
                        </span>
                    </Button>)}
                </div>
            </PopUp>
            {shown && <Button type="button" variant="text" onClick={() => pick(null)}>Fjern</Button>}
        </div>
    </PickedValue>
}

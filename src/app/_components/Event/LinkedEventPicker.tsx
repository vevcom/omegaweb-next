'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import Button from '@/components/UI/Button'
import PickedValue from '@/components/UI/PickedValue'
import PickInPopUp from '@/components/PopUp/PickInPopUp'
import { displayDate } from '@/lib/dates/displayDate'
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
    const pickText = usePickText()
    const shown = picked === undefined ? saved : linkable.find(event => event.id === picked) ?? null
    const pick = (eventId: number | null) => onPick(eventId === (saved?.id ?? null) ? undefined : eventId)

    return <PickedValue label={label} value={shown?.name ?? null} empty={texts.noLinkedEvent}>
        <PickInPopUp buttonText={shown ? texts.switch : texts.choose} onRemove={shown && (() => pick(null))}>
            {close => <div className="flex flex-col gap-2 w-[min(80vw,40rem)] max-h-[70svh] overflow-y-auto">
                <h3 className="m-0">{pickText(texts.choose)} {label.toLowerCase()}</h3>
                {linkable.length === 0 && <p className="m-0 text-base-content/80">
                    {pickText(texts.noneLinkable)}
                </p>}
                {linkable.map(event => <Button
                    key={event.id}
                    type="button"
                    variant="text"
                    className="flex flex-col items-start text-left"
                    onClick={() => {
                        pick(event.id)
                        close()
                    }}
                >
                    <span>{event.name}</span>
                    <span className="text-s text-base-content/80">
                        {[
                            displayDate(event.eventStart, false),
                            event.company?.name,
                            event.published ? null : pickText(texts.draft),
                        ].filter(Boolean).join(', ')}
                    </span>
                </Button>)}
            </div>}
        </PickInPopUp>
    </PickedValue>
}

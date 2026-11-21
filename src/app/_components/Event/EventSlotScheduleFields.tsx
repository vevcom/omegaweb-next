'use client'
import { osloDateTime } from '@/lib/dates/oslo'
import type { EventSetupBody } from './EventSetupSubmitters'
import type { Slot } from '@/services/events/slots/types'

const minutesClassName = 'max-w-none! mt-0!'

/** The schedule a slotted variant makes its slots from, as fields of its row, with the slots it gives. */
export default function EventSlotScheduleFields({ members: { Field, Show }, slots, suggestedStart }: {
    members: EventSetupBody['members'],
    /** Null while the schedule gives none, which the field that stands in the way says. */
    slots: Slot[] | null,
    /** Where a schedule that has no start yet begins, see `slotsStartOf`. */
    suggestedStart: Date | null,
}) {
    return <div className="flex flex-col gap-3">
        <div className="
            grid grid-cols-2 gap-x-4 gap-y-2
            max-mobile:grid-cols-1
        ">
            <Field
                kind="slotsStartFollows"
                name="variants.slotsStartFollows"
                label="Følger arrangementets start"
                errorRoom={false}
            >
                {(follows, stopFollowing) => <Field
                    kind="slotsStart"
                    name="variants.slotsStart"
                    label="Første tidsluke starter"
                    suggested={suggestedStart}
                    follows={follows}
                    onSetByHand={stopFollowing}
                />}
            </Field>
            <Field kind="number" name="variants.totalMinutes" label="Varer i alt, minutter" className={minutesClassName} />
            <Field kind="number" name="variants.slotMinutes" label="Hver tidsluke, minutter" className={minutesClassName} />
            <Field kind="number" name="variants.breakMinutes" label="Pause mellom, minutter" className={minutesClassName} />
        </div>
        <Field kind="boolean" name="variants.longBreaks" label="Lengre pauser innimellom" slider />
        <Show field="variants.longBreaks" is={true}>
            <div className="
                grid grid-cols-2 gap-x-4 gap-y-2
                max-mobile:grid-cols-1
            ">
                <Field
                    kind="number"
                    name="variants.longBreakEveryMinutes"
                    label="Lengre pause hvert n-te minutt fra start"
                    className={minutesClassName}
                />
                <Field
                    kind="number"
                    name="variants.longBreakMinutes"
                    label="Lengre pause, minutter"
                    className={minutesClassName}
                />
            </div>
            <p className="m-0 text-s text-base-content/80">
                Den første pausen som begynner ved eller etter hvert slikt minutt, regnet fra første tidsluke, blir lengre.
            </p>
        </Show>
        {slots && <SlotsPreview slots={slots} />}
    </div>
}

export function slotsInWords(count: number) {
    return count === 1 ? '1 tidsluke' : `${count} tidsluker`
}

/** The slots as they will be saved, in Oslo time, the day written out where it is not the first slot's. */
function SlotsPreview({ slots }: { slots: Slot[] }) {
    const first = slots[0]
    const last = slots[slots.length - 1]
    const onOtherDay = (date: Date) => (dayOf(date) === dayOf(first.start) ? '' : `${dayOf(date)} `)

    return <div className="flex flex-col gap-1">
        <p className="m-0 text-s text-base-content/80">
            {slotsInWords(slots.length)}, {dayOf(first.start)} {timeOf(first.start)}–{onOtherDay(last.end)}{timeOf(last.end)}
        </p>
        <ol className="m-0 p-0 list-none flex flex-wrap gap-1">
            {slots.map(slot => <li key={slot.start.getTime()} className="
                px-2 py-0.5 rounded-inner bg-base-100 text-s tabular-nums
            ">
                {onOtherDay(slot.start)}{timeOf(slot.start)}–{timeOf(slot.end)}
            </li>)}
        </ol>
    </div>
}

function timeOf(date: Date) {
    return osloDateTime(date).toFormat('HH:mm')
}

function dayOf(date: Date) {
    return osloDateTime(date).toFormat('dd.MM.')
}

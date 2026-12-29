'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { placementsIn, slotPlacingSetupOf } from '@/services/events/setupDraft'
import { slotPlacingSetupSchema } from '@/services/events/slots/schemas'
import { displaySlot, onOneDay, slotDay } from '@/services/events/slots/display'
import OptionCards from '@/components/UI/OptionCards'
import { SelectString } from '@/components/UI/Select'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { useLayoutEffect } from 'react'
import type { Slot, SlotBoard, SlotPlacingSetup } from '@/services/events/slots/types'

const WAITING_LIST = 'WAITING_LIST'

const placings = [
    { value: 'PLACE', title: texts.placeEach, hint: texts.placeEachHint },
    { value: 'REMOVE', title: texts.deregisterAll, hint: texts.deregisterAllHint },
] as const

/**
 * Where those who hold a slot go when the schedule of their variant gives other slots: each to one
 * of the new slots or to the waiting list, or all of them removed. Saved with the form, and those
 * whose time changes are told of it then. Shows nothing, and holds no placing, while the save would
 * keep the slots.
 */
export default function EventSlotPlacing({ held, slots, board, onChoose, onFollow }: {
    held: unknown,
    /** The slots to place them in, see `slotsToPlaceIn`. */
    slots: Slot[] | null,
    board: SlotBoard,
    onChoose: (placing: SlotPlacingSetup) => void,
    /** Takes the placing as the schedule and those registered change it, which is no choice of the administrator. */
    onFollow: (placing: SlotPlacingSetup) => void,
}) {
    const pickText = usePickText()
    const choice = hasShapeOf(slotPlacingSetupSchema, held) ? held : { removeEveryone: false, chosen: [], placing: null }
    const following = slotPlacingSetupOf(choice, board, slots)
    useLayoutEffect(() => {
        if (JSON.stringify(following.placing) !== JSON.stringify(choice.placing ?? null)) onFollow(following)
    })
    if (!slots) return null

    const { removeEveryone, chosen } = choice
    const choose = (changes: Partial<SlotPlacingSetup>) => (
        onChoose(slotPlacingSetupOf({ ...choice, ...changes }, board, slots))
    )
    const placements = placementsIn(slots, board, chosen)
    const slotOptions = [
        ...slots.map(slot => ({ value: String(slot.start.getTime()), label: displaySlot(slot) })),
        { value: WAITING_LIST, label: texts.waitingList },
    ]
    const twoInOneSlot = !removeEveryone && sharesASlot(placements)
    // The save refuses these, as it keeps a place that is paid for.
    const paidWaiting = removeEveryone ? [] : placements.filter(placement => placement.paid && !placement.slotStart)

    return <div className="flex flex-col gap-2">
        <p className="m-0 font-medium">{pickText(texts.slotHolders)}</p>
        <p className="m-0 text-s text-base-content/80">
            {pickText(texts.slotsReplaced({
                slots: slots.length,
                day: onOneDay(slots) ? slotDay(slots[0].start) : null,
                holders: placements.length,
            }))}
        </p>
        <OptionCards
            options={[...placings]}
            value={removeEveryone ? 'REMOVE' : 'PLACE'}
            onChange={picked => choose({ removeEveryone: picked === 'REMOVE' })}
        />
        {!removeEveryone && <ul className="m-0 p-0 list-none flex flex-col gap-1">
            {placements.map(placement => <li key={placement.registrationId} className="
                grid grid-cols-[1fr_1fr_minmax(0,20rem)] items-center gap-2
                max-mobile:grid-cols-1
            ">
                <span>{placement.name}</span>
                <span className="text-s text-base-content/80 tabular-nums">
                    {pickText(texts.hadSlot(displaySlot(placement.slot)))}
                </span>
                <SelectString
                    label={texts.newSlotFor(placement.name)}
                    options={slotOptions}
                    value={placement.slotStart ? String(placement.slotStart.getTime()) : WAITING_LIST}
                    onChange={value => choose({
                        chosen: [
                            ...chosen.filter(other => other.registrationId !== placement.registrationId),
                            {
                                registrationId: placement.registrationId,
                                slotStart: value === WAITING_LIST ? null : new Date(Number(value)),
                            },
                        ],
                    })}
                    className="max-w-none! mt-0!"
                />
            </li>)}
        </ul>}
        <p role="status" className="
            m-0 text-s text-warning
            empty:hidden
        ">
            {twoInOneSlot && 'To er plassert i samme tidsluke. '}
            {paidWaiting.length > 0 && `${paidWaiting.map(placement => placement.name).join(' og ')} har betalt for `
                + 'plassen og kan ikke settes på ventelisten. Gi dem en tidsluke, eller meld dem av.'}
        </p>
    </div>
}

/** Whether two are placed in one slot, which the save refuses. */
function sharesASlot(placements: { slotStart: Date | null }[]) {
    const starts = placements.flatMap(placement => (placement.slotStart ? [placement.slotStart.getTime()] : []))
    return new Set(starts).size !== starts.length
}

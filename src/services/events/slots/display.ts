import { osloDateTime } from '@/lib/dates/oslo'
import type { Slot } from './types'

export function displaySlot(slot: Slot) {
    return `${slotDay(slot.start)} ${slotClock(slot)}`
}

/** From and to on the clock in Oslo. */
export function slotClock(slot: Slot) {
    return `${slotTime(slot.start)}–${slotTime(slot.end)}`
}

export function slotDay(date: Date) {
    return osloDateTime(date).toFormat('dd.MM.')
}

/** Whether the slots are all on one day in Oslo, which is then said once. */
export function onOneDay(slots: Slot[]) {
    return slots.every(slot => slotDay(slot.start) === slotDay(slots[0].start))
}

export function slotTime(date: Date) {
    return osloDateTime(date).toFormat('HH:mm')
}

export function slotsInWords(count: number) {
    return {
        nb: count === 1 ? '1 tidsluke' : `${count} tidsluker`,
        nn: count === 1 ? '1 tidsluke' : `${count} tidsluker`,
        en: count === 1 ? '1 time slot' : `${count} time slots`,
    }
}

export function placesInWords(count: number) {
    return {
        nb: count === 1 ? '1 plass' : `${count} plasser`,
        nn: count === 1 ? '1 plass' : `${count} plassar`,
        en: count === 1 ? '1 place' : `${count} places`,
    }
}

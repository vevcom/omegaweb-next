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

export function slotTime(date: Date) {
    return osloDateTime(date).toFormat('HH:mm')
}

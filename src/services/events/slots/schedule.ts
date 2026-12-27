import { defaultLongBreak, defaultSlotScheduleLengths, slotScheduleLimits } from './constants'
import { slotsInWords } from './display'
import type { Slot, SlotSchedule, SlotScheduleProblem, SlotScheduleSetup } from './types'

const MINUTE_MS = 60 * 1000

/** A time as the form and the slots show it, without seconds. */
export function wholeMinute(date: Date) {
    return new Date(Math.floor(date.getTime() / MINUTE_MS) * MINUTE_MS)
}

export function defaultSlotSchedule(start: Date): SlotSchedule {
    return { start: wholeMinute(start), ...defaultSlotScheduleLengths }
}

/** A schedule as the fields of the setup form. Without one they are the default, with no start. */
export function slotScheduleSetupOf(schedule: SlotSchedule | null) {
    const { start, longBreakEveryMinutes, longBreakMinutes, ...lengths } = schedule
        ?? { start: undefined, ...defaultSlotScheduleLengths }
    const longBreaks = longBreakEveryMinutes !== null || longBreakMinutes !== null
    return {
        slotsStart: start,
        slotsStartFollows: schedule === null,
        ...lengths,
        longBreaks,
        ...(longBreaks ? { longBreakEveryMinutes, longBreakMinutes } : defaultLongBreak),
    } satisfies SlotScheduleSetup
}

/**
 * The slots a schedule gives: one after another from its start, a break between each, as many as
 * end within its total length. With longer breaks, the first break that begins at or after each
 * whole multiple of `longBreakEveryMinutes` from the start is a longer one, and a multiple passed
 * during a longer break is served by it.
 *
 * The minutes are real ones, so across a change of the clock every slot keeps its length and the
 * clock in Oslo jumps between two of them. Takes a schedule within its limits, see `slotsOrProblem`.
 */
export function slotsOfSchedule(schedule: SlotSchedule): Slot[] {
    const at = (minutes: number) => new Date(schedule.start.getTime() + minutes * MINUTE_MS)
    const { slotMinutes, breakMinutes, totalMinutes, longBreakEveryMinutes, longBreakMinutes } = schedule
    const longBreak = longBreakEveryMinutes !== null && longBreakMinutes !== null
        ? { every: longBreakEveryMinutes, minutes: longBreakMinutes }
        : null
    const slots: Slot[] = []
    let nextLongBreakAt = longBreak?.every ?? Infinity
    for (let begins = 0; begins + slotMinutes <= totalMinutes;) {
        const ends = begins + slotMinutes
        slots.push({ start: at(begins), end: at(ends) })
        if (longBreak && ends >= nextLongBreakAt) {
            begins = ends + longBreak.minutes
            nextLongBreakAt = (Math.floor(begins / longBreak.every) + 1) * longBreak.every
        } else {
            begins = ends + breakMinutes
        }
    }
    return slots
}

/** Whether two lists of slots, each in order, are at the same times. */
export function sameSlots(some: Slot[], others: Slot[]) {
    return some.length === others.length && some.every((slot, index) => (
        slot.start.getTime() === others[index].start.getTime() && slot.end.getTime() === others[index].end.getTime()
    ))
}

/**
 * The schedule the fields of the setup form make and the slots it gives, or what stands in the way
 * of it giving any and the field where that is put right.
 */
export function slotsOrProblem(
    setup: SlotScheduleSetup,
): { slots: Slot[], schedule: SlotSchedule, problem: null } | { slots: null, schedule: null, problem: SlotScheduleProblem } {
    const { slotsStart, slotMinutes, breakMinutes, totalMinutes, longBreakEveryMinutes, longBreakMinutes } = setup
    const limits = slotScheduleLimits
    if (!slotsStart || Number.isNaN(slotsStart.getTime())) {
        return refused('slotsStart', 'Sett når den første tidsluken starter.')
    }
    if (!within(slotMinutes, limits.slotMinutes)) {
        return refused('slotMinutes',
            `En tidsluke må vare fra ${limits.slotMinutes.min} til ${limits.slotMinutes.max} minutter.`)
    }
    if (!within(breakMinutes, limits.breakMinutes)) {
        return refused('breakMinutes',
            `Pausen mellom tidslukene må være fra ${limits.breakMinutes.min} til ${limits.breakMinutes.max} minutter.`)
    }
    if (!within(totalMinutes, limits.totalMinutes)) {
        return refused('totalMinutes',
            `Timeplanen må vare fra ${limits.totalMinutes.min} til ${limits.totalMinutes.max} minutter.`)
    }
    const schedule: SlotSchedule = {
        start: wholeMinute(slotsStart),
        slotMinutes,
        breakMinutes,
        totalMinutes,
        longBreakEveryMinutes: null,
        longBreakMinutes: null,
    }
    if (setup.longBreaks) {
        if (!within(longBreakEveryMinutes, limits.longBreakEveryMinutes)) {
            return refused('longBreakEveryMinutes',
                `Det må gå fra ${limits.longBreakEveryMinutes.min} til ${limits.longBreakEveryMinutes.max} minutter `
                + 'mellom de lengre pausene.')
        }
        if (!within(longBreakMinutes, { min: breakMinutes + 1, max: limits.longBreakMinutes.max })) {
            return refused('longBreakMinutes',
                `En lengre pause må være lengre enn den vanlige, og maks ${limits.longBreakMinutes.max} minutter.`)
        }
        schedule.longBreakEveryMinutes = longBreakEveryMinutes
        schedule.longBreakMinutes = longBreakMinutes
    }

    const slots = slotsOfSchedule(schedule)
    const { min, max } = limits.slots
    if (slots.length < min) {
        return refused('totalMinutes', 'Timeplanen gir ingen tidsluker. Gjør den lengre, eller tidslukene kortere.')
    }
    if (slots.length > max) {
        return refused('totalMinutes', `Timeplanen gir ${slotsInWords(slots.length)}, men det kan være maks ${max}.`)
    }
    return { slots, schedule, problem: null }
}

function within(value: number | null | undefined, { min, max }: { min: number, max: number }): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

function refused(field: SlotScheduleProblem['field'], message: string) {
    return { slots: null, schedule: null, problem: { field, message } }
}

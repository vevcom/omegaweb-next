import { eventRegistrationActs } from '@/services/events/registration/acts'
import { eventRegistrationLib } from '@/services/events/registration/lib'
import { expect, test } from '@jest/globals'

const opens = new Date('2027-01-10T12:00:00Z')
const closes = new Date('2027-01-12T12:00:00Z')
const variant = { registrationStart: opens, registrationEnd: closes }
const justBefore = (instant: Date) => new Date(instant.getTime() - 1)
const justAfter = (instant: Date) => new Date(instant.getTime() + 1)

test('registration is open from the instant it opens to the instant it closes, both among them', () => {
    const stateAt = (now: Date) => eventRegistrationLib.periodFor(variant, { now }).state
    expect([justBefore(opens), opens, closes, justAfter(closes)].map(stateAt)).toEqual([
        'NOT_OPEN', 'OPEN', 'OPEN', 'CLOSED',
    ])
})

test('one held back waits their minutes past the start, and is not kept waiting once registration has closed', () => {
    const minutesHeldBack = 3 * 24 * 60
    const periodAt = (now: Date) => eventRegistrationLib.periodFor(variant, { now, minutesHeldBack })
    const opensAt = new Date('2027-01-13T12:00:00Z')
    expect(periodAt(closes)).toEqual({ state: 'NOT_OPEN', opensAt })
    expect(periodAt(justAfter(closes))).toEqual({ state: 'CLOSED', opensAt })
})

test('a place is given up, a slot switched and a note edited at the instant registration closes, and not after', () => {
    const facts = { registration: { state: 'IN_QUOTA' as const }, event: { bindingRegistration: false }, variant }
    const refusalsAt = (now: Date) => [
        eventRegistrationActs.leave.refusalOf(facts, now),
        eventRegistrationActs.switchSlot.refusalOf(facts, now),
        eventRegistrationActs.editNote.refusalOf(facts, now),
    ]
    expect(refusalsAt(closes)).toEqual([null, null, null])
    expect(refusalsAt(justAfter(closes))).toEqual([
        'PLACE_IS_KEPT_ONCE_CLOSED', 'REGISTRATION_IS_NOT_OPEN', 'REGISTRATION_HAS_CLOSED',
    ])
})

test('one asks to be deregistered until the instant the event starts', () => {
    const facts = { registration: { attendedAt: null }, event: { bindingRegistration: true, eventStart: opens } }
    const refusalAt = (now: Date) => eventRegistrationActs.askToBeDeregistered.refusalOf(facts, now)
    expect([justBefore(opens), opens].map(refusalAt)).toEqual([null, 'EVENT_HAS_STARTED'])
})

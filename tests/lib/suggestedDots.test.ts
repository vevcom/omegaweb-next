/**
 * @timezone Europe/Oslo
 *
 * The clock in Oslo changes, and where the machine has a zone without that change a rule by days of the calendar
 * would pass.
 */
import { suggestedDotsOf } from '@/services/events/deregistration/suggestedDots'
import { eventDotRules } from '@/services/events/dotRules'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { EventKind } from '@/prisma-generated-pn-types'

const HOUR = 60 * 60 * 1000
const others = { NO_SHOW: 90, LATE_ARRIVAL: 91, BEHAVIOUR: 92 }
const eventStart = new Date('2027-01-20T16:00:00Z')
const before = (hours: number, milliseconds = 0) => new Date(eventStart.getTime() - hours * HOUR + milliseconds)

function dotsAsking(askedAt: Date, { kind = 'COMPANY_PRESENTATION', closed = before(48), promotedAt = null }: {
    kind?: EventKind,
    closed?: Date,
    promotedAt?: Date | null,
} = {}) {
    return suggestedDotsOf({ event: { kind, eventStart }, registrationEnd: closed, promotedAt }, askedAt)
}

describe('the dots suggested for a deregistration', () => {
    // Other numbers than the app's, so that what follows them is seen to come from the configuration.
    beforeEach(() => {
        jest.replaceProperty(eventDotRules, 'suggested', {
            ORDINARY: { ...others, LATE_DEREGISTRATION: 2 },
            COMPANY_PRESENTATION: { ...others, LATE_DEREGISTRATION: 5 },
            SPEED_INTERVIEW: { ...others, LATE_DEREGISTRATION: 6 },
        })
        jest.replaceProperty(eventDotRules, 'lateDeregistration', {
            freeHoursAfterRegistrationCloses: 3,
            freeUntilHoursBeforeEvent: 30,
            freeHoursAfterPlaceFromWaitingList: 7,
        })
    })
    afterEach(() => {
        jest.restoreAllMocks()
    })

    test('are those of the kind once it is late', () => {
        expect(dotsAsking(before(1), { kind: 'ORDINARY' })).toBe(2)
        expect(dotsAsking(before(1), { kind: 'COMPANY_PRESENTATION' })).toBe(5)
        expect(dotsAsking(before(1), { kind: 'SPEED_INTERVIEW' })).toBe(6)
    })

    test('are none until registration has been closed for the hours that are free', () => {
        expect(dotsAsking(before(5), { closed: before(8) })).toBe(0)
        expect(dotsAsking(before(5, 1), { closed: before(8) })).toBe(5)
    })

    test('are none with more hours left than it is late from', () => {
        expect(dotsAsking(before(30, -1))).toBe(0)
        expect(dotsAsking(before(30))).toBe(5)
    })

    test('are none in the first hours of a place from the waiting list', () => {
        expect(dotsAsking(before(2), { promotedAt: before(9) })).toBe(0)
        expect(dotsAsking(before(2, 1), { promotedAt: before(9) })).toBe(5)
    })

    test('go by real hours across a change of the clock', () => {
        // The clock in Oslo goes from 02:00 to 03:00 on the 28th, so 05:00 the day before is 30 hours earlier.
        const place = {
            event: { kind: 'ORDINARY' as const, eventStart: new Date('2027-03-28T12:00:00+02:00') },
            registrationEnd: new Date('2027-03-26T12:00:00+01:00'),
            promotedAt: null,
        }
        expect(suggestedDotsOf(place, new Date('2027-03-27T05:00:00+01:00'))).toBe(2)
        expect(suggestedDotsOf(place, new Date('2027-03-27T04:59:00+01:00'))).toBe(0)
    })
})

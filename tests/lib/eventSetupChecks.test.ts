import { eventSetupChecks, hasNoTime, requiredLinkedEventProblems } from '@/services/events/setupChecks'
import { texts as eventTexts } from '@/services/events/texts'
import { texts as slotTexts } from '@/services/events/slots/texts'
import { defaultSlotSchedule, slotScheduleSetupOf } from '@/services/events/slots/schedule'
import { missingOf, softIssuesOf } from '@/services/softCheck'
import { activeMembersOf, writtenAs } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import type { EventSetupChecked } from '@/services/events/setupChecks'

const HOUR = 60 * 60 * 1000
const at = (hours: number) => new Date(Date.UTC(2026, 10, 10) + hours * HOUR)
// What an emptied date field writes.
const noInstant = new Date('')

const variant = {
    name: 'Påmelding',
    registrationStart: at(0),
    registrationEnd: at(10),
    takesPayment: false,
    quotas: [{ places: 10 }],
}
const paying = { ...variant, takesPayment: true, price: 100, paymentStart: at(0), paymentEnd: at(20) }
const ready = {
    location: 'Lophtet',
    eventStart: at(24),
    eventEnd: at(26),
    canBeViewedBy: 'ALL' as const,
    ledgerAccountSelection: 1,
    variants: [paying],
    adminRequirements: [{ conditions: [activeMembersOf(1)] }],
}

/** Each finding as the field it is put on, its level and its message. */
const findings = (setup: EventSetupChecked) => softIssuesOf(eventSetupChecks, setup).map(issue => [
    issue.path.join('.'), issue.level, issue.message,
])

describe('the soft check of publishing an event', () => {
    test('finds nothing in a finished event', () => {
        expect(findings(ready)).toEqual([])
    })

    test.each([
        ['an event with no time', { eventEnd: ready.eventStart }, [
            'eventEnd', 'missing', eventTexts.timeMissing,
        ]],
        ['an event that ends before it starts', { eventStart: at(30) }, [
            'eventEnd', 'missing', eventTexts.timeMissing,
        ]],
        ['an emptied start of the event', { eventStart: noInstant }, [
            'eventEnd', 'missing', eventTexts.timeMissing,
        ]],
        ['an emptied end of the event', { eventEnd: noInstant }, [
            'eventEnd', 'missing', eventTexts.timeMissing,
        ]],
        ['no place', { location: ' ' }, ['location', 'missing', eventTexts.locationMissing]],
        ['seen only by those who can register, with no quotas', { canBeViewedBy: 'CAN_REGISTER' as const, variants: [] }, [
            'canBeViewedBy', 'missing', eventTexts.seenByNoOne,
        ]],
        ['no one to administrate it', { adminRequirements: [{ conditions: [] }] }, [
            'adminRequirements', 'missing', eventTexts.administratorsMissing,
        ]],
        ['administrators that could not be read', { adminRequirements: undefined }, [
            'adminRequirements', 'missing', eventTexts.administratorsMissing,
        ]],
        ['payment without an account', { ledgerAccountSelection: null }, [
            'ledgerAccountSelection', 'missing', eventTexts.accountMissing,
        ]],
        ['no start of registration', { variants: [{ ...variant, registrationStart: null }] }, [
            'variants.0.registrationStart', 'missing', eventTexts.registrationPeriodMissing,
        ]],
        ['no end of registration', { variants: [{ ...variant, registrationEnd: null }] }, [
            'variants.0.registrationEnd', 'missing', eventTexts.registrationPeriodMissing,
        ]],
        ['an emptied start of registration', { variants: [{ ...variant, registrationStart: noInstant }] }, [
            'variants.0.registrationStart', 'missing', eventTexts.registrationPeriodMissing,
        ]],
        ['an emptied end of registration', { variants: [{ ...variant, registrationEnd: noInstant }] }, [
            'variants.0.registrationEnd', 'missing', eventTexts.registrationPeriodMissing,
        ]],
        ['registration that ends before it starts', { variants: [{ ...variant, registrationStart: at(11) }] }, [
            'variants.0.registrationEnd', 'missing', eventTexts.registrationEndsBeforeStart,
        ]],
        ['registration that ends after the event has started', { variants: [{ ...variant, registrationEnd: at(25) }] }, [
            'variants.0.registrationEnd', 'warning', eventTexts.registrationEndsAfterEventStart,
        ]],
        ['no places', { variants: [{ ...variant, quotas: [{ places: 0 }, { places: undefined }] }] }, [
            'variants.0.quotas.0.places', 'warning', eventTexts.placesMissing,
        ]],
        ['no price', { variants: [{ ...paying, price: 0 }] }, ['variants.0.price', 'missing', eventTexts.priceMissing]],
        ['no start of payment', { variants: [{ ...paying, paymentStart: undefined }] }, [
            'variants.0.paymentStart', 'missing', eventTexts.paymentPeriodMissing,
        ]],
        ['no end of payment', { variants: [{ ...paying, paymentEnd: null }] }, [
            'variants.0.paymentEnd', 'missing', eventTexts.paymentPeriodMissing,
        ]],
        ['an emptied start of payment', { variants: [{ ...paying, paymentStart: noInstant }] }, [
            'variants.0.paymentStart', 'missing', eventTexts.paymentPeriodMissing,
        ]],
        ['an emptied end of payment', { variants: [{ ...paying, paymentEnd: noInstant }] }, [
            'variants.0.paymentEnd', 'missing', eventTexts.paymentPeriodMissing,
        ]],
        ['payment that ends before it starts', { variants: [{ ...paying, paymentStart: at(21) }] }, [
            'variants.0.paymentEnd', 'missing', eventTexts.paymentEndsBeforeStart,
        ]],
        ['a payment deadline before registration closes', { variants: [{ ...paying, paymentEnd: at(5) }] }, [
            'variants.0.paymentEnd', 'warning', eventTexts.paymentEndsBeforeRegistration,
        ]],
    ])('finds %s, at the field where it is put right', (_, change, finding) => {
        expect(findings({ ...ready, ...change })).toEqual([finding])
    })

    test('lists its findings in the order of the checks', () => {
        expect(findings({
            ...ready,
            location: '',
            eventEnd: ready.eventStart,
            ledgerAccountSelection: null,
            adminRequirements: [],
        }).map(([path]) => path)).toEqual(['eventEnd', 'location', 'adminRequirements', 'ledgerAccountSelection'])
    })

    test('stands in the way of publishing only with what is missing', () => {
        const warned = { ...ready, variants: [{ ...variant, registrationEnd: at(25), quotas: [{ places: 0 }] }] }
        expect(findings(warned).map(([, level]) => level)).toEqual(['warning', 'warning'])
        expect(missingOf(eventSetupChecks, warned)).toEqual([])

        expect(missingOf(eventSetupChecks, { ...ready, location: null, variants: [{ ...paying, price: 0 }] }))
            .toEqual([eventTexts.locationMissing, eventTexts.priceMissing])
    })

    test('names the variant when there are several', () => {
        expect(findings({ ...ready, variants: [{ ...paying, price: 0, name: 'VIP' }, variant] }))
            .toEqual([['variants.0.price', 'missing', {
                nb: 'VIP: Prisen mangler.',
                nn: 'VIP: Prisen manglar.',
                en: 'VIP: The price is missing.',
            }]])
    })

    test('an event that starts and ends at the same instant has no time', () => {
        expect(hasNoTime({ eventStart: at(24), eventEnd: at(24) })).toBe(true)
        expect(hasNoTime(ready)).toBe(false)
    })
})

describe('the soft check of a slotted variant', () => {
    // Eight slots from the start of the event, the last ending an hour and fifty-five minutes in.
    const slotted = {
        ...variant,
        registrationType: 'SLOTTED' as const,
        ...slotScheduleSetupOf(defaultSlotSchedule(ready.eventStart)),
        totalMinutes: 115,
        quotas: [{ places: 8 }],
    }
    const eventWith = (changes: Partial<NonNullable<EventSetupChecked['variants']>[number]>) => ({
        ...ready,
        variants: [{ ...slotted, ...changes }],
    })

    test('finds nothing when its places are its slots and the slots are within the event', () => {
        expect(findings(eventWith({}))).toEqual([])
        expect(findings(eventWith({ quotas: [{ places: 5 }, { places: 3 }] }))).toEqual([])
    })

    test('asks for a schedule that gives slots, at the field that stands in the way', () => {
        const noStart = ['variants.0.slotsStart', 'missing', slotTexts.startMissing]
        expect(findings(eventWith({ ...slotScheduleSetupOf(null) }))).toEqual([noStart])
        expect(findings(eventWith({ slotsStart: noInstant }))).toEqual([noStart])
        expect(findings(eventWith({ slotMinutes: 2 })))
            .toEqual([['variants.0.slotMinutes', 'missing', slotTexts.slotLength({ min: 3, max: 120 })]])
    })

    test('asks for as many places as there are slots, whatever the quotas', () => {
        const finding = (places: number) => [
            'variants.0.quotas.0.places', 'missing', slotTexts.placesNotSlots({ places, slots: 8 }),
        ]
        expect(findings(eventWith({ quotas: [{ places: 7 }] }))).toEqual([finding(7)])
        expect(findings(eventWith({ quotas: [{ places: 4 }, { places: 3 }] }))).toEqual([finding(7)])
        // It does not say as well that no places are set, which the slots set.
        expect(findings(eventWith({ quotas: [{ places: 0 }] }))).toEqual([finding(0)])
    })

    test('says that there is one slot where the schedule gives one', () => {
        const oneSlot = { slotMinutes: 10, breakMinutes: 0, totalMinutes: 10, quotas: [{ places: 2 }] }
        expect(findings(eventWith(oneSlot))).toEqual([[
            'variants.0.quotas.0.places', 'missing', slotTexts.placesNotSlots({ places: 2, slots: 1 }),
        ]])
    })

    test('asks for slots within the time of the event, the end of the last one included', () => {
        const outside = ['variants.0.slotsStart', 'missing', slotTexts.slotsOutsideEvent]
        // Five slots of 25 minutes, the last from 1:40 to 2:05 into an event of two hours.
        const late = eventWith({ quotas: [{ places: 5 }], slotMinutes: 25, breakMinutes: 0, totalMinutes: 125 })
        expect(findings(late)).toEqual([outside])
        expect(findings(eventWith({ slotsStart: at(23) }))).toEqual([outside])
        const filling = eventWith({ quotas: [{ places: 4 }], slotMinutes: 30, breakMinutes: 0, totalMinutes: 120 })
        expect(findings(filling)).toEqual([])
        // The schedule starts on the whole minute the event starts within.
        expect(findings({ ...eventWith({}), eventStart: new Date(ready.eventStart.getTime() + 17_456) })).toEqual([])
    })

    test('leaves the slots alone while the event has no time, which is asked for instead', () => {
        expect(findings({ ...eventWith({}), eventEnd: ready.eventStart }))
            .toEqual([['eventEnd', 'missing', eventTexts.timeMissing]])
    })

    test('names the variant when there are several', () => {
        expect(findings({ ...ready, variants: [variant, { ...slotted, name: 'Intervju', slotsStart: null }] }))
            .toEqual([['variants.1.slotsStart', 'missing', writtenAs('Intervju: Sett når den første tidsluken starter.')]])
    })
})

describe('the linked event a seat is required on', () => {
    const linkedEvent = { published: true, takesRegistration: true }

    test('stands in the way until it is published and takes registration', () => {
        expect(requiredLinkedEventProblems(linkedEvent)).toEqual([])
        expect(requiredLinkedEventProblems({ ...linkedEvent, published: false })).toEqual([
            eventTexts.presentationNotPublished,
        ])
        expect(requiredLinkedEventProblems({ ...linkedEvent, takesRegistration: false })).toEqual([
            eventTexts.presentationWithoutRegistration,
        ])
    })

    test('is said only not to be ready to one it is hidden from', () => {
        const notReady = [eventTexts.presentationNotReady]
        const hidden = { ...linkedEvent, hidden: true }
        expect(requiredLinkedEventProblems(hidden)).toEqual([])
        expect(requiredLinkedEventProblems({ ...hidden, published: false })).toEqual(notReady)
        expect(requiredLinkedEventProblems({ ...hidden, takesRegistration: false })).toEqual(notReady)
    })
})

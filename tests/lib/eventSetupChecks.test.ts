import { eventSetupChecks, hasNoTime, requiredLinkedEventProblems } from '@/services/events/setupChecks'
import { defaultSlotSchedule, slotScheduleSetupOf } from '@/services/events/slots/schedule'
import { missingOf, softIssuesOf } from '@/services/softCheck'
import { activeMembersOf } from 'tests/utils'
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
            'eventEnd', 'missing', 'Sett når arrangementet starter og slutter.',
        ]],
        ['an event that ends before it starts', { eventStart: at(30) }, [
            'eventEnd', 'missing', 'Sett når arrangementet starter og slutter.',
        ]],
        ['an emptied start of the event', { eventStart: noInstant }, [
            'eventEnd', 'missing', 'Sett når arrangementet starter og slutter.',
        ]],
        ['an emptied end of the event', { eventEnd: noInstant }, [
            'eventEnd', 'missing', 'Sett når arrangementet starter og slutter.',
        ]],
        ['no place', { location: ' ' }, ['location', 'missing', 'Sett hvor arrangementet er.']],
        ['seen only by those who can register, with no quotas', { canBeViewedBy: 'CAN_REGISTER' as const, variants: [] }, [
            'canBeViewedBy', 'missing', 'Bare de som kan melde seg på ser arrangementet, men det har ingen kvoter.',
        ]],
        ['no one to administrate it', { adminRequirements: [{ conditions: [] }] }, [
            'adminRequirements', 'missing', 'Velg hvem som kan administrere arrangementet.',
        ]],
        ['administrators that could not be read', { adminRequirements: undefined }, [
            'adminRequirements', 'missing', 'Velg hvem som kan administrere arrangementet.',
        ]],
        ['payment without an account', { ledgerAccountSelection: null }, [
            'ledgerAccountSelection', 'missing', 'Arrangementet tar betaling, men er ikke knyttet til en konto.',
        ]],
        ['no start of registration', { variants: [{ ...variant, registrationStart: null }] }, [
            'variants.0.registrationStart', 'missing', 'Påmeldingsperioden må settes.',
        ]],
        ['no end of registration', { variants: [{ ...variant, registrationEnd: null }] }, [
            'variants.0.registrationEnd', 'missing', 'Påmeldingsperioden må settes.',
        ]],
        ['an emptied start of registration', { variants: [{ ...variant, registrationStart: noInstant }] }, [
            'variants.0.registrationStart', 'missing', 'Påmeldingsperioden må settes.',
        ]],
        ['an emptied end of registration', { variants: [{ ...variant, registrationEnd: noInstant }] }, [
            'variants.0.registrationEnd', 'missing', 'Påmeldingsperioden må settes.',
        ]],
        ['registration that ends before it starts', { variants: [{ ...variant, registrationStart: at(11) }] }, [
            'variants.0.registrationEnd', 'missing', 'Påmeldingen slutter før den starter.',
        ]],
        ['registration that ends after the event has started', { variants: [{ ...variant, registrationEnd: at(25) }] }, [
            'variants.0.registrationEnd', 'warning', 'Påmeldingen slutter etter at arrangementet har startet.',
        ]],
        ['no places', { variants: [{ ...variant, quotas: [{ places: 0 }, { places: undefined }] }] }, [
            'variants.0.quotas.0.places', 'warning', 'Ingen plasser er satt.',
        ]],
        ['no price', { variants: [{ ...paying, price: 0 }] }, ['variants.0.price', 'missing', 'Prisen mangler.']],
        ['no start of payment', { variants: [{ ...paying, paymentStart: undefined }] }, [
            'variants.0.paymentStart', 'missing', 'Betalingsperioden må settes.',
        ]],
        ['no end of payment', { variants: [{ ...paying, paymentEnd: null }] }, [
            'variants.0.paymentEnd', 'missing', 'Betalingsperioden må settes.',
        ]],
        ['an emptied start of payment', { variants: [{ ...paying, paymentStart: noInstant }] }, [
            'variants.0.paymentStart', 'missing', 'Betalingsperioden må settes.',
        ]],
        ['an emptied end of payment', { variants: [{ ...paying, paymentEnd: noInstant }] }, [
            'variants.0.paymentEnd', 'missing', 'Betalingsperioden må settes.',
        ]],
        ['payment that ends before it starts', { variants: [{ ...paying, paymentStart: at(21) }] }, [
            'variants.0.paymentEnd', 'missing', 'Betalingen slutter før den starter.',
        ]],
        ['a payment deadline before registration closes', { variants: [{ ...paying, paymentEnd: at(5) }] }, [
            'variants.0.paymentEnd', 'warning', 'Betalingsfristen er før påmeldingen stenger.',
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
            .toEqual(['Sett hvor arrangementet er.', 'Prisen mangler.'])
    })

    test('names the variant when there are several', () => {
        expect(findings({ ...ready, variants: [{ ...paying, price: 0, name: 'VIP' }, variant] }))
            .toEqual([['variants.0.price', 'missing', 'VIP: Prisen mangler.']])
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
        const noStart = ['variants.0.slotsStart', 'missing', 'Sett når den første tidsluken starter.']
        expect(findings(eventWith({ ...slotScheduleSetupOf(null) }))).toEqual([noStart])
        expect(findings(eventWith({ slotsStart: noInstant }))).toEqual([noStart])
        expect(findings(eventWith({ slotMinutes: 2 })))
            .toEqual([['variants.0.slotMinutes', 'missing', 'En tidsluke må vare fra 3 til 120 minutter.']])
    })

    test('asks for as many places as there are slots, whatever the quotas', () => {
        const finding = (places: number) => [
            'variants.0.quotas.0.places', 'missing', `Kvotene har ${places} plasser til sammen, men det er 8 tidsluker.`,
        ]
        expect(findings(eventWith({ quotas: [{ places: 7 }] }))).toEqual([finding(7)])
        expect(findings(eventWith({ quotas: [{ places: 4 }, { places: 3 }] }))).toEqual([finding(7)])
        // It does not say as well that no places are set, which the slots set.
        expect(findings(eventWith({ quotas: [{ places: 0 }] }))).toEqual([finding(0)])
    })

    test('says that there is one slot where the schedule gives one', () => {
        const oneSlot = { slotMinutes: 10, breakMinutes: 0, totalMinutes: 10, quotas: [{ places: 2 }] }
        expect(findings(eventWith(oneSlot))).toEqual([[
            'variants.0.quotas.0.places', 'missing', 'Kvotene har 2 plasser til sammen, men det er 1 tidsluke.',
        ]])
    })

    test('asks for slots within the time of the event, the end of the last one included', () => {
        const outside = ['variants.0.slotsStart', 'missing', 'Tidslukene ligger utenfor tiden arrangementet varer.']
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
            .toEqual([['eventEnd', 'missing', 'Sett når arrangementet starter og slutter.']])
    })

    test('names the variant when there are several', () => {
        expect(findings({ ...ready, variants: [variant, { ...slotted, name: 'Intervju', slotsStart: null }] }))
            .toEqual([['variants.1.slotsStart', 'missing', 'Intervju: Sett når den første tidsluken starter.']])
    })
})

describe('the linked event a seat is required on', () => {
    const linkedEvent = { published: true, takesRegistration: true }

    test('stands in the way until it is published and takes registration', () => {
        expect(requiredLinkedEventProblems(linkedEvent)).toEqual([])
        expect(requiredLinkedEventProblems({ ...linkedEvent, published: false })).toEqual([
            'Påmeldingen krever plass på bedriftspresentasjonen, som ikke er publisert.',
        ])
        expect(requiredLinkedEventProblems({ ...linkedEvent, takesRegistration: false })).toEqual([
            'Påmeldingen krever plass på bedriftspresentasjonen, som ikke tar påmelding.',
        ])
    })

    test('is said only not to be ready to one it is hidden from', () => {
        const notReady = ['Påmeldingen krever plass på en presentasjon som ikke er klar for påmelding.']
        const hidden = { ...linkedEvent, hidden: true }
        expect(requiredLinkedEventProblems(hidden)).toEqual([])
        expect(requiredLinkedEventProblems({ ...hidden, published: false })).toEqual(notReady)
        expect(requiredLinkedEventProblems({ ...hidden, takesRegistration: false })).toEqual(notReady)
    })
})

import { createFormStore } from '@/components/Form/formStore'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { createContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { SlotBoard } from '@/services/events/slots/types'
import type { FormStore } from '@/components/Form/formStore'
import type React from 'react'
import type { ReactNode } from 'react'

// A render on the server runs no effect, and these kinds write in one, so each effect is run as it is rendered. The
// kinds are imported after the mock.
jest.mock('react', () => ({
    ...jest.requireActual<typeof React>('react'),
    useEffect: (effect: () => void) => {
        effect()
    },
    useLayoutEffect: (effect: () => void) => {
        effect()
    },
}))
const loading = Promise.all([import('@/components/Form/Field'), import('@/components/Event/EventSetupKinds')])
const OwnStoreContext = createContext<FormStore | null>(null)
let Field: ReturnType<typeof makeFieldOf>

beforeAll(async () => {
    Field = makeFieldOf(await loading)
})

const nothingRefused = () => []
const eventStart = new Date('2027-01-20T15:15:00Z')

describe('the start of the first slot', () => {
    const startAfterShowing = (slotsStart?: Date) => {
        const store = createFormStore(nothingRefused, { slotsStart })
        render(store, <Field
            kind="slotsStart"
            name="slotsStart"
            label="Første tidsluke starter"
            suggested={eventStart}
            follows={!slotsStart}
            onSetByHand={() => undefined}
        />)
        return store.value('slotsStart')
    }

    test('is the suggested one where the variant has none', () => {
        expect(startAfterShowing()).toEqual(eventStart)
    })

    test('is left as it is where it is set, or has been emptied', () => {
        const saved = new Date('2027-01-20T16:00:00Z')
        const emptied = new Date(NaN)

        expect(startAfterShowing(saved)).toBe(saved)
        expect(startAfterShowing(emptied)).toBe(emptied)
    })
})

describe('the places of the one quota of a slotted variant', () => {
    const show = (store: FormStore, slotCount: number | null) => render(
        store,
        <Field kind="slotPlaces" name="places" label="Plasser" slotCount={slotCount} />,
    )

    test('follow the slots, and are a change when the schedule is changed', () => {
        const store = createFormStore(nothingRefused, { places: 8, totalMinutes: 120 })
        expect(show(store, 8)).toContain('8, én per tidsluke')
        expect(store.unsaved()).toBe(false)

        store.setValue('totalMinutes', 60)
        show(store, 4)
        expect(store.value('places')).toBe(4)
        store.discard()
        expect(store.value('places')).toBe(8)
    })

    test('stay as they are while the schedule gives no slots', () => {
        const store = createFormStore(nothingRefused, { places: 8 })

        expect(show(store, null)).toContain('Én per tidsluke')
        expect(store.value('places')).toBe(8)
    })
})

describe('the placing of those who hold a slot', () => {
    const at = (minutes: number) => new Date(eventStart.getTime() + minutes * 60 * 1000)
    const slotAt = (minutes: number) => ({ start: at(minutes), end: at(minutes + 10) })
    const boardOf = (...registrationIds: number[]): SlotBoard => ({
        slots: registrationIds.map((registrationId, index) => ({
            id: index + 1,
            ...slotAt(index * 15),
            holder: { registrationId, name: `Påmeldt ${registrationId}`, paid: registrationId === 1 },
        })),
        withoutSlot: [],
    })
    const allPaid = ({ slots, withoutSlot }: SlotBoard): SlotBoard => ({
        slots: slots.map(slot => ({ ...slot, holder: slot.holder && { ...slot.holder, paid: true } })),
        withoutSlot,
    })
    const show = (store: FormStore, slots: ReturnType<typeof slotAt>[] | null, board = boardOf(1, 2)) => render(
        store,
        <Field kind="slotPlacing" name="slotPlacing" label="De som har en tidsluke" slots={slots} board={board} />,
    )
    const placingOf = (store: FormStore) => store.value('slotPlacing')

    test('follows the schedule and those registered, and is gone again when the slots are the saved ones', () => {
        const store = createFormStore(nothingRefused, {})
        const shown = show(store, [slotAt(5)])
        expect(shown).toContain('Ny tidsluke for Påmeldt 2')
        expect(placingOf(store)).toMatchObject({ placing: {
            removeEveryone: false,
            placements: [{ registrationId: 1, slotStart: at(5) }, { registrationId: 2, slotStart: null }],
        } })

        show(store, [slotAt(5)], boardOf(2))
        expect(placingOf(store)).toMatchObject({ placing: { placements: [{ registrationId: 2, slotStart: at(5) }] } })

        expect(show(store, null)).not.toContain('Ny tidsluke')
        expect(placingOf(store)).toMatchObject({ placing: null })
    })

    test('is not written where no one has to be placed, so the form has no change to save', () => {
        const store = createFormStore(nothingRefused, {})
        show(store, null)

        expect(placingOf(store)).toBeUndefined()
        expect(store.unsaved()).toBe(false)
    })

    test('keeps what was chosen, and warns of what the save refuses', () => {
        const chosen = [{ registrationId: 1, slotStart: null }, { registrationId: 2, slotStart: at(5) }]
        const store = createFormStore(nothingRefused, { slotPlacing: { removeEveryone: false, chosen, placing: null } })

        expect(show(store, [slotAt(5), slotAt(20)])).toContain('Påmeldt 1 har betalt for plassen')
        expect(placingOf(store)).toMatchObject({ chosen, placing: { placements: chosen } })
        expect(show(store, [slotAt(5), slotAt(20)])).not.toContain('To er plassert i samme tidsluke')

        const inOne = chosen.map(placement => ({ ...placement, slotStart: at(5) }))
        const doubled = createFormStore(nothingRefused, {
            slotPlacing: { removeEveryone: false, chosen: inOne, placing: null },
        })
        expect(show(doubled, [slotAt(5), slotAt(20)])).toContain('To er plassert i samme tidsluke')
    })

    test('names all who have paid and are left waiting', () => {
        const store = createFormStore(nothingRefused, {})

        expect(show(store, [slotAt(5)], allPaid(boardOf(1, 2, 3, 4))))
            .toContain('Påmeldt 2, Påmeldt 3 og Påmeldt 4 har betalt for plassen')
    })
})

function render(store: FormStore, field: ReactNode) {
    return renderToStaticMarkup(<OwnStoreContext.Provider value={store}>{field}</OwnStoreContext.Provider>)
}

function makeFieldOf([{ makeField }, { eventSetupKinds }]: Awaited<typeof loading>) {
    return makeField(OwnStoreContext, eventSetupKinds)
}

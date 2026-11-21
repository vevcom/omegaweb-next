import { createFormStore } from '@/components/Form/formStore'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { createContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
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

function render(store: FormStore, field: ReactNode) {
    return renderToStaticMarkup(<OwnStoreContext.Provider value={store}>{field}</OwnStoreContext.Provider>)
}

function makeFieldOf([{ makeField }, { eventSetupKinds }]: Awaited<typeof loading>) {
    return makeField(OwnStoreContext, eventSetupKinds)
}

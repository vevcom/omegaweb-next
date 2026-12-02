import { createFormStore } from '@/components/Form/Declared/formStore'
import { makeShow, makeValues, valuesReading } from '@/components/Form/Declared/Show'
import { RowContext } from '@/components/Form/Declared/rowContext'
import { describe, expect, test } from '@jest/globals'
import { createContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FormStore } from '@/components/Form/Declared/formStore'

const nothingRefused = () => []

const OwnStoreContext = createContext<FormStore | null>(null)
const Show = makeShow(OwnStoreContext)
const Values = makeValues(OwnStoreContext)

describe('a part shown by the value of a field', () => {
    test('is shown while the field holds the value, and not otherwise', () => {
        const store = createFormStore(nothingRefused, { indefiniteDate: false })
        expect(renderedEndDate(store)).toBe('<p>Reserver fram til</p>')

        store.setValue('indefiniteDate', true)
        expect(renderedEndDate(store)).toBe('')

        store.setValue('indefiniteDate', undefined)
        expect(renderedEndDate(store)).toBe('')
    })

    test('takes its fields out of what is sent while it is hidden, and keeps what was typed in them', () => {
        const store = createFormStore(nothingRefused, { indefiniteDate: false })
        const christmasEve = new Date('2026-12-24T00:00:00.000Z')
        store.mount('indefiniteDate', false)
        const hideEndDate = store.mount('endDate', undefined)
        store.setValue('endDate', christmasEve)

        store.setValue('indefiniteDate', true)
        hideEndDate()
        expect(store.startSubmit()).toEqual({ indefiniteDate: true })

        store.succeed()
        store.clearSuccess()
        store.setValue('indefiniteDate', false)
        store.mount('endDate', undefined)
        expect(store.startSubmit()).toEqual({ indefiniteDate: false, endDate: christmasEve })
    })
})

describe('values read under a submitter', () => {
    test('are given to the function in the order of their names, inside a row that row\'s', () => {
        const store = createFormStore(nothingRefused, {
            name: 'Julebord',
            variants: [{ name: 'Medlem', places: 40 }, { name: 'Gjest', places: 10 }],
        })
        const second = { list: 'variants', path: 'variants.1' }
        const rendered = renderToStaticMarkup(
            <OwnStoreContext.Provider value={store}>
                <RowContext.Provider value={{ rows: [second], index: 1, count: 2, remove: () => {}, handle: null }}>
                    <Values of={['variants.places', 'name', 'variants.name']}>
                        {values => <p>{values.join(', ')}</p>}
                    </Values>
                </RowContext.Provider>
            </OwnStoreContext.Provider>
        )
        expect(rendered).toBe('<p>10, Julebord, Gjest</p>')
    })

    test('are none for no names', () => {
        const store = createFormStore(nothingRefused, { name: 'Julebord' })
        const rendered = renderToStaticMarkup(
            <OwnStoreContext.Provider value={store}>
                <Values of={[]}>{values => <p>{values.length}</p>}</Values>
            </OwnStoreContext.Provider>
        )
        expect(rendered).toBe('<p>0</p>')
    })

    test('are read again for a change of one of them, and for a change of no other field', () => {
        const store = createFormStore(nothingRefused, { name: 'Julebord', place: 'Lophtet', variants: [{ name: 'Medlem' }] })
        const reading = valuesReading(store, ['name', 'variants.0.name'], false)
        let notified = 0
        reading.subscribe(() => {
            notified += 1
        })
        const first = reading.read()
        expect(first).toEqual(['Julebord', 'Medlem'])

        store.setValue('place', 'Kjellern')
        expect(notified).toBe(0)
        expect(reading.read()).toBe(first)

        store.setValue('variants.0.name', 'Gjest')
        expect(notified).toBe(1)
        expect(reading.read()).toEqual(['Julebord', 'Gjest'])

        store.setValue('variants', [{ name: 'Alle' }])
        expect(notified).toBe(2)
        expect(reading.read()).toEqual(['Julebord', 'Alle'])
    })

    test('keep the same array while none of them changes, so a notice that changes nothing renders nothing again', () => {
        const store = createFormStore(nothingRefused, { name: 'Julebord', place: 'Lophtet' })
        const reading = valuesReading(store, ['name'], true)
        let notified = 0
        reading.subscribe(() => {
            notified += 1
        })
        const first = reading.read()

        store.setValue('place', 'Kjellern')
        store.setValue('name', 'Sommerfest')
        expect(notified).toBeGreaterThan(0)
        expect(reading.read()).toBe(first)
    })

    test('as last saved are read again when a field mounts with its empty value where the defaults had none', () => {
        const store = createFormStore(nothingRefused, {})
        const reading = valuesReading(store, ['password'], true)
        let notified = 0
        reading.subscribe(() => {
            notified += 1
        })
        expect(reading.read()).toEqual([undefined])

        store.mount('password', '')
        expect(notified).toBe(1)
        expect(reading.read()).toEqual([''])
    })

    test('as it was last saved is what was sent, and not what was typed while the save was under way', () => {
        const store = createFormStore(nothingRefused, { password: '' })
        store.mount('password', '')
        store.setValue('password', 'lagret-passord')
        expect(renderedPassword(store)).toBe('<p>lagret-passord</p><p></p>')

        expect(store.startSubmit()).toEqual({ password: 'lagret-passord' })
        store.setValue('password', 'lagret-passord-endret')
        store.succeed()
        expect(renderedPassword(store)).toBe('<p>lagret-passord-endret</p><p>lagret-passord</p>')

        store.discard()
        expect(renderedPassword(store)).toBe('<p>lagret-passord</p><p>lagret-passord</p>')
    })

    test('as it was last saved is what the form started from before a save, and stays so when it is refused', () => {
        const store = createFormStore(nothingRefused, { password: 'fra-start' })
        store.mount('password', '')
        store.setValue('password', 'skrevet')
        store.startSubmit()
        store.refuse([{ message: 'Nei' }])
        expect(renderedPassword(store)).toBe('<p>skrevet</p><p>fra-start</p>')
    })
})

function renderedPassword(store: FormStore) {
    return renderToStaticMarkup(
        <OwnStoreContext.Provider value={store}>
            <Password />
        </OwnStoreContext.Provider>
    )
}

function Password() {
    return <>
        <Values of={['password']}>{([typed]) => <p>{String(typed)}</p>}</Values>
        <Values of={['password']} saved>{([saved]) => <p>{String(saved)}</p>}</Values>
    </>
}

function renderedEndDate(store: FormStore) {
    return renderToStaticMarkup(
        <OwnStoreContext.Provider value={store}>
            <Show field="indefiniteDate" is={false}><p>Reserver fram til</p></Show>
        </OwnStoreContext.Provider>
    )
}

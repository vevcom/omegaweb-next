import { createFormStore } from '@/components/Form/Declared/formStore'
import { makeShow, makeUseValue } from '@/components/Form/Declared/Show'
import { describe, expect, test } from '@jest/globals'
import { createContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FormStore } from '@/components/Form/Declared/formStore'

const nothingRefused = () => []

const OwnStoreContext = createContext<FormStore | null>(null)
const Show = makeShow(OwnStoreContext)
const useValue = makeUseValue(OwnStoreContext)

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

describe('a value read under a submitter', () => {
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
    const typed = useValue('password')
    const saved = useValue('password', { saved: true })
    return <><p>{String(typed)}</p><p>{String(saved)}</p></>
}

function renderedEndDate(store: FormStore) {
    return renderToStaticMarkup(
        <OwnStoreContext.Provider value={store}>
            <Show field="indefiniteDate" is={false}><p>Reserver fram til</p></Show>
        </OwnStoreContext.Provider>
    )
}

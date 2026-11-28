import { createFormStore } from '@/components/Form/Declared/formStore'
import { makeShow } from '@/components/Form/Declared/Show'
import { describe, expect, test } from '@jest/globals'
import { createContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FormStore } from '@/components/Form/Declared/formStore'

const nothingRefused = () => []

const OwnStoreContext = createContext<FormStore | null>(null)
const Show = makeShow(OwnStoreContext)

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

function renderedEndDate(store: FormStore) {
    return renderToStaticMarkup(
        <OwnStoreContext.Provider value={store}>
            <Show field="indefiniteDate" is={false}><p>Reserver fram til</p></Show>
        </OwnStoreContext.Provider>
    )
}

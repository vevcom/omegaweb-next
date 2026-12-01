import { makeField } from '@/components/Form/Declared/Field'
import { createFormStore } from '@/components/Form/Declared/formStore'
import { kinds } from '@/components/Form/Declared/Kinds/kinds'
import { errorRoomClassName } from '@/components/Form/constants'
import { describe, expect, test } from '@jest/globals'
import { createContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FormStore } from '@/components/Form/Declared/formStore'

const OwnStoreContext = createContext<FormStore | null>(null)
const Field = makeField(OwnStoreContext, kinds)

describe('a field that keeps no room for its error', () => {
    test('shows its error right after its input, laid over from the input\'s own anchor', () => {
        const store = createFormStore(() => [])
        store.mount('name', '')
        store.refuse([{ path: ['name'], message: 'Navnet er for kort' }])

        const rendered = renderToStaticMarkup(
            <OwnStoreContext.Provider value={store}>
                <Field kind="string" name="name" label="Navn" errorRoom={false} />
            </OwnStoreContext.Provider>
        )

        const input = rendered.indexOf('name="name"')
        const anchorName = /<div style="anchor-name:([^"]+)">/.exec(rendered)?.[1]
        const error = /<p[^>]*style="([^"]*)"[^>]*>Navnet er for kort<\/p>/.exec(rendered)
        expect(input).toBeGreaterThan(-1)
        expect(error?.index).toBeGreaterThan(input)
        // Nothing stands between the input and its error, so the error is read right after it.
        expect(rendered.slice(input, error?.index).match(/<(?!\/|input|label|div)[a-z]+/g) ?? []).toEqual([])
        expect(error?.[1]).toContain(`position-anchor:${anchorName}`)
        expect(rendered).not.toContain(errorRoomClassName)
    })
})

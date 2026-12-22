import { makeField } from '@/components/Form/Field'
import { createFormStore } from '@/components/Form/formStore'
import { kinds } from '@/components/Form/Kinds/kinds'
import { describe, expect, test } from '@jest/globals'
import { createContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FormStore } from '@/components/Form/formStore'

const OwnStoreContext = createContext<FormStore | null>(null)
const Field = makeField(OwnStoreContext, kinds)

describe('a field of a row of a list', () => {
    test('is an error in development outside a row of its list, where its writes would go nowhere', () => {
        const store = createFormStore(() => [], { variants: [{ name: 'VIP' }] })
        expect(() => renderToStaticMarkup(
            <OwnStoreContext.Provider value={store}>
                <Field kind="string" name="variants.name" label="Navn" />
            </OwnStoreContext.Provider>
        )).toThrow('The name "variants.name" is a name in the rows of the list "variants", and is not inside a row of it.')
    })
})

import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PropTypes as DropdownPropTypes } from '@/components/UI/Dropdown'
import type React from 'react'

let mockHanded: DropdownPropTypes<number> | undefined

// A render on the server runs no effect, and the kind writes what is shown in one, so each effect is run as it is
// rendered. Picking in the dropdown needs a DOM, so it is replaced by one that hands over what it is given. The kind
// is imported after the mocks.
jest.mock('react', () => ({
    ...jest.requireActual<typeof React>('react'),
    useEffect: (effect: () => void) => {
        effect()
    },
    useLayoutEffect: (effect: () => void) => {
        effect()
    },
}))
jest.mock('../../../src/app/_components/UI/Dropdown', () => ({
    __esModule: true,
    default: (props: DropdownPropTypes<number>) => {
        mockHanded = props
        return null
    },
}))
const loading = import('@/components/Form/Declared/Kinds/DropdownKind')
let DropdownField: Awaited<typeof loading>['dropdownKind']['Component']

beforeAll(async () => {
    DropdownField = (await loading).dropdownKind.Component
})

beforeEach(() => {
    mockHanded = undefined
})

const groups = [
    { value: null, label: 'Meg selv' },
    { value: 5, label: 'Vevcom', section: 'Komité' },
    { value: 9, label: 'Bilkom', section: 'Komité' },
]

describe('a dropdown of a declared form', () => {
    test('writes as a select writes: the first option, also none, while it holds a value none of its options has', () => {
        expect(renderedWith(undefined).shown).toEqual([[null]])
        expect(renderedWith(7).shown).toEqual([[null]])
        expect(renderedWith(9).shown).toEqual([])
        expect(renderedWith(null).shown).toEqual([])
    })

    test('shows the option it holds, with the sections of its options', () => {
        const { handed } = renderedWith(9)

        expect(handed?.value).toBe(2)
        expect(handed?.options.map(option => option.section)).toEqual([undefined, 'Komité', 'Komité'])
        expect(handed?.searchable).toBe(true)
    })

    test('writes the value of the option picked, also none, and leaves the field', () => {
        const { handed, set, leave } = renderedWith(9)
        if (handed?.multiple) throw new Error('A dropdown of a declared form picks one option.')
        handed?.onChange?.(0)
        handed?.onChange?.(1)

        expect(set.mock.calls).toEqual([[null], [5]])
        expect(leave).toHaveBeenCalledTimes(2)
    })
})

/** The kind's component rendered as a field binds it, holding `value`: what it handed the dropdown, set and showed. */
function renderedWith(value: unknown) {
    const set = jest.fn<(value: string | number | null | undefined) => void>()
    const setShown = jest.fn<(value: string | number | null) => void>()
    const leave = jest.fn()
    const field = { name: 'groupId', value, set, setReader: jest.fn(), startFromReader: jest.fn(), setShown, leave }
    renderToStaticMarkup(<DropdownField label="Gruppe" options={groups} searchable field={field} />)
    return { handed: mockHanded, set, leave, shown: setShown.mock.calls }
}

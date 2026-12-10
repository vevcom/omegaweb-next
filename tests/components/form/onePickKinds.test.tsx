import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PropTypes as SelectPropTypes } from '@/components/UI/Select'
import type React from 'react'

type Handed = { value: unknown, defaultValue: unknown, onChange?: (picked: string) => void }

let mockHanded: Handed | undefined

// A render on the server runs no effect, and the kinds write what is shown in one, so each effect is run as it is
// rendered. The shared select keeps its own pick unless it is given a value it holds to, which needs a DOM to see, so
// it is replaced by one that hands over what it is given. The kinds are imported after the mocks.
jest.mock('react', () => ({
    ...jest.requireActual<typeof React>('react'),
    useEffect: (effect: () => void) => {
        effect()
    },
    useLayoutEffect: (effect: () => void) => {
        effect()
    },
}))
jest.mock('../../../src/app/_components/UI/Select', () => ({
    SelectString: ({ value, defaultValue, onChange }: SelectPropTypes<string>) => {
        mockHanded = { value, defaultValue, onChange }
        return null
    },
    SelectNumber: ({ value, defaultValue }: SelectPropTypes<number>) => {
        mockHanded = { value, defaultValue }
        return null
    },
}))
const loading = Promise.all([
    import('@/components/Ledger/Accounts/LedgerAccountKinds'),
    import('@/components/Chat/SpaceAdmin/SpaceSubSubmitters'),
])
let onePickKinds: OnePick[] = []

beforeAll(async () => {
    const [{ ledgerAccountKinds }, { roomMemberKinds }] = await loading
    onePickKinds = [ledgerAccountKinds.oneGroup.Component, roomMemberKinds.oneUser.Component]
})

beforeEach(() => {
    mockHanded = undefined
})

const options = [{ value: 4, label: '1. klasse' }, { value: 9, label: '2. klasse' }]

type OnePick = Awaited<typeof loading>[0]['ledgerAccountKinds']['oneGroup']['Component']

describe('a kind that picks one of its options and writes a list of it', () => {
    test('gives the select a value it holds to for whatever the form holds, also an empty list after a pick', () => {
        onePickKinds.forEach(Component => {
            const picked = renderedWith(Component, [9])
            const emptied = renderedWith(Component, [])

            expect(picked.handed).toEqual({ value: '1', defaultValue: undefined, onChange: expect.any(Function) })
            expect(emptied.handed?.value).toEqual(expect.stringMatching(/./))
            expect(emptied.handed?.defaultValue).toBeUndefined()
        })
    })

    test('writes the first option, which the browser shows, when it holds none of its options', () => {
        onePickKinds.forEach(Component => {
            expect(renderedWith(Component, []).shown).toEqual([[[4]]])
            expect(renderedWith(Component, [9]).shown).toEqual([])
        })
    })

    test('writes the option picked as a list of it', () => {
        onePickKinds.forEach(Component => {
            const { handed, set } = renderedWith(Component, [9])
            handed?.onChange?.('0')

            expect(set.mock.calls).toEqual([[[4]]])
        })
    })
})

/** The kind's component rendered as a field binds it, holding `value`: what it handed the select, set and showed. */
function renderedWith(Component: OnePick, value: unknown) {
    const set = jest.fn<(value: number[] | undefined) => void>()
    const setShown = jest.fn<(value: number[]) => void>()
    const field = {
        name: 'ids',
        value,
        set,
        setReader: jest.fn(),
        startFromReader: jest.fn(),
        setShown,
        leave: jest.fn(),
    }
    renderToStaticMarkup(<Component label="Gruppe" options={options} field={field} />)
    return { handed: mockHanded, set, shown: setShown.mock.calls }
}

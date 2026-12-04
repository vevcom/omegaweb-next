import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type React from 'react'
import type { ReactNode } from 'react'

type Pressable = { onClick: () => void, role?: string }
type Typeable = { onFocus: () => void, onChange: (event: { target: { value: string } }) => void }

let mockUseState: ((initial: unknown) => [unknown, (next: unknown) => void]) | undefined
let mockButtons: Pressable[] = []
let mockInputs: Typeable[] = []

// A render on the server keeps no state between renders and no element, so the dropdown is rendered by
// `renderedAsInPage`, whose `useState` stands in for React's while it renders, and the props of each button and
// text field are taken as they are rendered, for the test to press and type in them as a user would. The dropdown
// is imported after the mocks, since an import at the top is run before them.
jest.mock('react', () => {
    const actual = jest.requireActual<typeof React>('react')
    return {
        ...actual,
        useState: (initial: unknown) => (mockUseState ? mockUseState(initial) : actual.useState(initial)),
    }
})
jest.mock('react/jsx-runtime', () => {
    const actual = jest.requireActual<typeof JsxRuntime>('react/jsx-runtime')
    return {
        ...actual,
        jsx: (...args: Parameters<typeof actual.jsx>) => actual.jsx(...mockTaking(args)),
        jsxs: (...args: Parameters<typeof actual.jsxs>) => actual.jsxs(...mockTaking(args)),
    }
})
jest.mock('react/jsx-dev-runtime', () => {
    const actual = jest.requireActual<typeof JsxDevRuntime>('react/jsx-dev-runtime')
    return { ...actual, jsxDEV: (...args: Parameters<typeof actual.jsxDEV>) => actual.jsxDEV(...mockTaking(args)) }
})
const loading = import('@/components/UI/Dropdown')
let Dropdown: Awaited<typeof loading>['default']

beforeAll(async () => {
    Dropdown = (await loading).default
})

const committees = [
    { value: 1, label: 'Vevcom', section: 'Komité' },
    { value: 2, label: 'Bilkom', section: 'Komité' },
    { value: 3, label: 'Omegaspill', section: 'Interessegruppe' },
]

const sectionOrOption = /role="presentation"[^>]*>([^<]*)<|role="option"[^>]*><span[^>]*>([^<]*)</g

describe('the shared dropdown', () => {
    test('a pick of several toggles its option and leaves the options open', () => {
        const onChange = jest.fn()
        const dropdown = renderedAsInPage(() => (
            <Dropdown label="Grupper" options={committees} multiple onChange={onChange} />
        ))

        dropdown.open()
        dropdown.pick('Bilkom')
        expect(onChange).toHaveBeenLastCalledWith([2])
        expect(dropdown.isOpen()).toBe(true)
        expect(dropdown.picked()).toEqual(['Bilkom'])

        dropdown.pick('Vevcom')
        dropdown.pick('Bilkom')
        expect(onChange).toHaveBeenLastCalledWith([1])
        expect(dropdown.isOpen()).toBe(true)
        expect(dropdown.picked()).toEqual(['Vevcom'])
    })

    test('a single pick closes the options and shows what is picked', () => {
        const onChange = jest.fn()
        const dropdown = renderedAsInPage(() => (
            <Dropdown label="Gruppe" name="groupId" options={committees} onChange={onChange} />
        ))

        dropdown.open()
        dropdown.pick('Omegaspill')

        expect(onChange).toHaveBeenLastCalledWith(3)
        expect(dropdown.isOpen()).toBe(false)
        expect(dropdown.markup()).toContain('name="groupId" value="3"')
        expect(dropdown.markup()).toContain('>Omegaspill</span>')
    })

    test('offers every option under its section, and a search those whose label holds what is typed', () => {
        const dropdown = renderedAsInPage(() => <Dropdown label="Gruppe" options={committees} searchable />)

        dropdown.focusSearch()
        expect(dropdown.offered()).toEqual(['Komité', 'Vevcom', 'Bilkom', 'Interessegruppe', 'Omegaspill'])

        dropdown.type('SPILL')
        expect(dropdown.offered()).toEqual(['Interessegruppe', 'Omegaspill'])
    })
})

/**
 * The dropdown as a page renders it: its state is kept between renders, and a render that sets it is rendered
 * again before it is taken as shown. It is opened, picked in and typed in through the props of its button, its
 * options and its text field, and read from its markup.
 */
function renderedAsInPage(element: () => ReactNode) {
    const states = new Map<number, unknown>()
    let hook = 0
    let stale = true
    let shown = ''
    render()

    return {
        open: () => act(() => mockButtons.find(button => button.role === undefined)?.onClick()),
        focusSearch: () => act(() => mockInputs[0].onFocus()),
        type: (value: string) => act(() => mockInputs[0].onChange({ target: { value } })),
        pick: (label: string) => {
            const index = optionsIn(shown).findIndex(option => option.label === label)
            if (index < 0) throw new Error(`The dropdown offers no '${label}'.`)
            act(() => mockButtons.filter(button => button.role === 'option')[index].onClick())
        },
        isOpen: () => shown.includes('role="listbox"'),
        picked: () => optionsIn(shown).filter(option => option.selected).map(option => option.label),
        offered: () => Array.from(shown.matchAll(sectionOrOption)).map((match): string => match[1] ?? match[2]),
        markup: () => shown,
    }

    function act(event: () => void) {
        event()
        render()
    }

    function render() {
        while (stale) {
            stale = false
            hook = 0
            mockButtons = []
            mockInputs = []
            mockUseState = useKeptState
            shown = renderToStaticMarkup(element())
            mockUseState = undefined
        }
    }

    function useKeptState(initial: unknown): [unknown, (next: unknown) => void] {
        const at = hook++
        if (!states.has(at)) states.set(at, isUpdater(initial) ? initial(undefined) : initial)
        return [states.get(at), update => {
            states.set(at, isUpdater(update) ? update(states.get(at)) : update)
            stale = true
        }]
    }
}

function optionsIn(markup: string) {
    return Array.from(markup.matchAll(/role="option" aria-selected="(true|false)"[^>]*><span[^>]*>([^<]*)</g))
        .map(match => ({ selected: match[1] === 'true', label: match[2] }))
}

/** A state's initial value given as a function, or an update given as one, which React calls. */
function isUpdater(value: unknown): value is (previous: unknown) => unknown {
    return typeof value === 'function'
}

function mockTaking<Args extends unknown[]>(args: Args): Args {
    const [type, props] = args
    if (type === 'button' && isPressable(props)) mockButtons.push(props)
    if (type === 'input' && isTypeable(props)) mockInputs.push(props)
    return args
}

function isPressable(props: unknown): props is Pressable {
    return typeof props === 'object' && props !== null && 'onClick' in props && typeof props.onClick === 'function'
}

function isTypeable(props: unknown): props is Typeable {
    return typeof props === 'object' && props !== null && 'onChange' in props && typeof props.onChange === 'function'
}

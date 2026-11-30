/**
 * @timezone Europe/Oslo
 *
 * Oslo is an hour ahead of UTC in winter, so the first half hour of a day there is the day before in UTC.
 */
import { makeField } from '@/components/Form/Declared/Field'
import { createFormStore } from '@/components/Form/Declared/formStore'
import { dateFromUtcInputValue, dateOfInputValue, utcInputValue } from '@/lib/dates/dateInputValue'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { createContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FormStore } from '@/components/Form/Declared/formStore'
import type { PropTypes as SelectPropTypes } from '@/components/UI/Select'
import type { JSONContent } from '@tiptap/react'
import type { ReactElement } from 'react'

// The colour kind reads no more of a change than the value of its target.
type ColorInputProps = { value?: unknown, onChange?: (event: { target: { value: string } }) => void }

type EditorOptions = {
    content: unknown,
    onCreate?: (created: { editor: { getJSON: () => JSONContent } }) => void,
}

let mockSelect: SelectPropTypes<string> | undefined
let mockColorInput: ColorInputProps | undefined
let mockEditor: EditorOptions | undefined

// The input's own change event needs a DOM, so the select and the colour input are replaced by ones that hand over
// their props. The kinds are imported after them, since an import at the top is run before them.
jest.mock('../../../src/app/_components/UI/Select', () => ({
    SelectString: (props: SelectPropTypes<string>) => {
        mockSelect = props
        return null
    },
}))
jest.mock('../../../src/app/_components/UI/ColorInput', () => ({
    __esModule: true,
    default: (props: ColorInputProps) => {
        mockColorInput = props
        return null
    },
}))
// The editor needs a DOM too, so it is replaced by one that hands over what it is made with.
jest.mock('@tiptap/react', () => ({
    useEditor: (options: EditorOptions) => {
        mockEditor = options
        return null
    },
    EditorContent: () => null,
}))
const loadingKinds = import('@/components/Form/Declared/Kinds/kinds')
let kinds: Awaited<typeof loadingKinds>['kinds']

beforeAll(async () => {
    kinds = (await loadingKinds).kinds
})

describe('the date kind', () => {
    const halfPastMidnightInOslo = new Date('2026-02-28T23:30:00.000Z')
    const midnightInUtc = new Date('2026-03-01T00:00:00.000Z')

    test('shows a date in the browser\'s zone, as a date input in a FormData form does', () => {
        expect(renderedDate(halfPastMidnightInOslo, true)).toContain('value="2026-03-01T00:30"')
        expect(renderedDate(midnightInUtc, false)).toContain('value="2026-03-01"')
        expect(renderedDate(undefined, true)).not.toContain('value=')
    })

    test('writes what the server stores today of the same pick in a FormData form, and so what it shows', () => {
        expect(dateOfInputValue('2026-03-01T00:30')).toEqual(storedToday('2026-03-01T00:30', true))
        expect(dateOfInputValue('2026-03-01')).toEqual(storedToday('2026-03-01', false))
        expect(dateOfInputValue('2026-03-01T00:30')).toEqual(halfPastMidnightInOslo)
        expect(dateOfInputValue('2026-03-01')).toEqual(midnightInUtc)
        expect(dateOfInputValue('')).toBeUndefined()
    })
})

describe('the boolean kind', () => {
    test('is checked by true and by nothing else', () => {
        expect(renderedBoolean(true)).toContain('checked=""')
        expect(renderedBoolean(false)).not.toContain('checked=""')
        expect(renderedBoolean(undefined)).not.toContain('checked=""')
    })
})

describe('the select kind', () => {
    const options = [
        { value: null, label: 'Ingen' },
        { value: 7, label: 'Bedpres' },
        { value: 9, label: 'Kurs' },
    ]

    test('selects the option of its value, and none for no value', () => {
        expect(selectedPosition(9)).toBe('2')
        expect(selectedPosition(null)).toBe('0')
        expect(selectedPosition(undefined)).toBe('-1')
        expect(mockSelect?.options.map(option => option.label)).toEqual(['Ingen', 'Bedpres', 'Kurs'])
    })

    test('writes the value of the option picked, also none', () => {
        const set = jest.fn<(value: number | string | null | undefined) => void>()
        renderSelect(9, set)

        mockSelect?.onChange?.('1')
        mockSelect?.onChange?.('0')
        expect(set.mock.calls).toEqual([[7], [null]])
    })

    function selectedPosition(value: unknown) {
        renderSelect(value, jest.fn())
        return mockSelect?.value
    }

    function renderSelect(value: unknown, set: (value: number | string | null | undefined) => void) {
        renderToStaticMarkup(
            <kinds.select.Component label="Bedriftspresentasjon" field={binding(value, set)} options={options} />
        )
    }
})

describe('the colour kind', () => {
    test('shows the colour it holds as the input writes it, two digits a channel', () => {
        expect(shownColour({ red: 255, green: 8, blue: 0 })).toBe('#ff0800')
        expect(shownColour(undefined)).toBe('#000000')
    })

    test('writes the channels of the colour picked', () => {
        const set = jest.fn<(value: { red: number, green: number, blue: number } | undefined) => void>()
        renderToStaticMarkup(<kinds.colour.Component label="Farge" field={binding(undefined, set)} />)

        mockColorInput?.onChange?.({ target: { value: '#0a10ff' } })
        expect(set.mock.calls).toEqual([[{ red: 10, green: 16, blue: 255 }]])
    })

    test('untouched, submits black, which the input shows and a FormData form posted', () => {
        const OwnStoreContext = createContext<FormStore | null>(null)
        const Field = makeField(OwnStoreContext, kinds)
        const store = createFormStore(() => [])

        renderToStaticMarkup(
            <OwnStoreContext.Provider value={store}>
                <Field kind="colour" name="color" label="Farge" />
            </OwnStoreContext.Provider>
        )
        // A render on the server runs no effect, so the field is mounted as its effect would.
        store.mount('color', kinds.colour.emptyValue)

        expect(store.startSubmit()).toEqual({ color: { red: 0, green: 0, blue: 0 } })
    })

    function shownColour(value: unknown) {
        renderToStaticMarkup(<kinds.colour.Component label="Farge" field={binding(value, jest.fn())} />)
        return mockColorInput?.value
    }
})

describe('the rich text kind', () => {
    const html = '<p>Ledelsen har <strong>ansvaret</strong> for alt.</p>'
    // What tiptap reads of the html, which needs a DOM.
    const documentOfHtml = {
        type: 'doc',
        content: [{
            type: 'paragraph',
            content: [
                { type: 'text', text: 'Ledelsen har ' },
                { type: 'text', text: 'ansvaret', marks: [{ type: 'bold' }] },
                { type: 'text', text: ' for alt.' },
            ],
        }],
    }

    test('started from html and left untouched, submits the markdown of that html', async () => {
        const OwnStoreContext = createContext<FormStore | null>(null)
        const Field = makeField(OwnStoreContext, kinds)
        const store = createFormStore(() => [], { body: '' })

        await renderOnceLoaded(
            <OwnStoreContext.Provider value={store}>
                <Field kind="richText" name="body" label="Tekst" defaultHtml={html} />
            </OwnStoreContext.Provider>
        )
        // A render on the server runs no effect, so the field is mounted as its effect would.
        store.mount('body', '')
        expect(mockEditor?.content).toBe(html)
        mockEditor?.onCreate?.({ editor: { getJSON: () => documentOfHtml } })

        expect(store.startSubmit()).toEqual({ body: 'Ledelsen har **ansvaret** for alt.' })
    })

    // The editor is loaded when it is first rendered, so it is rendered again once it is.
    async function renderOnceLoaded(element: ReactElement) {
        renderToStaticMarkup(element)
        await new Promise(resolve => setTimeout(resolve))
        renderToStaticMarkup(element)
    }
})

/** What a date input in a FormData form posts of a pick, read as the server reads it in UTC. */
function storedToday(picked: string, includeTime: boolean) {
    return dateFromUtcInputValue(utcInputValue(new Date(picked), includeTime))
}

function renderedDate(value: Date | undefined, includeTime: boolean) {
    return renderToStaticMarkup(
        <kinds.date.Component label="Start" field={binding(value, jest.fn())} includeTime={includeTime} />
    )
}

function renderedBoolean(value: boolean | undefined) {
    return renderToStaticMarkup(<kinds.boolean.Component label="Kopier" field={binding(value, jest.fn())} />)
}

function binding<Writes>(value: unknown, set: (value: Writes | undefined) => void) {
    return {
        name: 'field',
        value,
        set,
        setReader: jest.fn(),
        startFromReader: jest.fn(),
        setShown: jest.fn(),
        leave: jest.fn(),
    }
}

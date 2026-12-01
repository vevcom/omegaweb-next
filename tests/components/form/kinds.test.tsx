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
import type { FormStore, FormValues } from '@/components/Form/Declared/formStore'
import type { ErrorMessage } from '@/services/error'
import type { PropTypes as SelectPropTypes } from '@/components/UI/Select'
import type Checkbox from '@/components/UI/Checkbox'
import type Slider from '@/components/UI/Slider'

/** What the tests read of a box, with a change typed as what the kinds read of it. */
type HandedBox = { checked?: boolean, disabled?: boolean, onChange?: (event: { target: { checked: boolean } }) => void }

let mockSelect: SelectPropTypes<string> | undefined
let mockCheckboxes: HandedBox[] = []
let mockSlider: HandedBox | undefined

// The input's own change event needs a DOM, so the select is replaced by one that hands over its props. The kinds
// are imported after it, since an import at the top is run before it.
jest.mock('../../../src/app/_components/UI/Select', () => ({
    SelectString: (props: SelectPropTypes<string>) => {
        mockSelect = props
        return null
    },
}))
// A box's change event needs a DOM too, so each box hands over its props and is rendered as it is.
jest.mock('../../../src/app/_components/UI/Checkbox', () => {
    const actual = jest.requireActual<{ default: typeof Checkbox }>('../../../src/app/_components/UI/Checkbox')
    return {
        __esModule: true,
        default: (props: HandedBox) => {
            mockCheckboxes.push(props)
            return actual.default(props)
        },
    }
})
jest.mock('../../../src/app/_components/UI/Slider', () => {
    const actual = jest.requireActual<{ default: typeof Slider }>('../../../src/app/_components/UI/Slider')
    return {
        __esModule: true,
        default: (props: HandedBox & { label: string }) => {
            mockSlider = props
            return actual.default(props)
        },
    }
})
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

    test('in a form that saves itself, saves a tick at once and not a second after it, as a box and as a slider', () => {
        expect(savedOfTick(false)).toEqual([[{ visible: true }]])
        expect(savedOfTick(true)).toEqual([[{ visible: true }]])
    })

    function savedOfTick(slider: boolean) {
        const OwnStoreContext = createContext<FormStore | null>(null)
        const Field = makeField(OwnStoreContext, kinds)
        const save = jest.fn<(values: FormValues) => Promise<ErrorMessage[]>>(() => Promise.resolve([]))
        const store = createFormStore(() => [], { visible: false }, { delayMs: 1000, save })

        mockCheckboxes = []
        mockSlider = undefined
        renderToStaticMarkup(
            <OwnStoreContext.Provider value={store}>
                <Field kind="boolean" name="visible" label="Synlig" slider={slider} />
            </OwnStoreContext.Provider>
        )
        // A render on the server runs no effect, so the field is mounted as its effect would.
        store.mount('visible', kinds.boolean.emptyValue)
        const input = slider ? mockSlider : mockCheckboxes[0]
        input?.onChange?.({ target: { checked: true } })
        return save.mock.calls
    }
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

describe('the choices kind', () => {
    const options = [
        { value: 'OMBUL_USE', label: 'Les ombul' },
        { value: 'JOBAD_USE', label: 'Les jobbannonser' },
        { value: 'USERS_ADMIN', label: 'Brukeradministrator', disabled: true },
    ]

    test('ticks the words it holds', () => {
        expect(renderChoices(['JOBAD_USE'], jest.fn()).match(/checked=""/g)).toHaveLength(1)
        expect(mockCheckboxes.map(box => box.checked)).toEqual([false, true, false])
        expect(mockCheckboxes.map(box => box.disabled)).toEqual([undefined, undefined, true])
    })

    test('writes the words ticked, keeping the others it holds', () => {
        const set = jest.fn<(value: (string | number)[] | undefined) => void>()
        renderChoices(['JOBAD_USE'], set)

        mockCheckboxes[0].onChange?.({ target: { checked: true } })
        mockCheckboxes[1].onChange?.({ target: { checked: false } })
        expect(set.mock.calls).toEqual([[['JOBAD_USE', 'OMBUL_USE']], [[]]])
    })

    function renderChoices(value: unknown, set: (value: (string | number)[] | undefined) => void) {
        mockCheckboxes = []
        return renderToStaticMarkup(
            <kinds.choices.Component label="Tilganger" field={binding(value, set)} options={options} />
        )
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

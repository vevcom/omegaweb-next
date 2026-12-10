/**
 * @timezone Europe/Oslo
 *
 * Oslo is an hour ahead of UTC in winter, so the first half hour of a day there is the day before in UTC.
 */
import { makeField } from '@/components/Form/Declared/Field'
import { defineKind } from '@/components/Form/Declared/Kinds/kind'
import { createFormStore } from '@/components/Form/Declared/formStore'
import { checkValues } from '@/components/Form/Declared/checkValues'
import { imageFileSchema } from '@/services/images/subservice/schemas'
import { dateFromUtcInputValue, dateOfInputValue, utcInputValue } from '@/lib/dates/dateInputValue'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { Component, createContext, isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { z } from 'zod'
import type { FormStore, FormValues } from '@/components/Form/Declared/formStore'
import type { ErrorMessage } from '@/services/error'
import type { PropTypes as SelectPropTypes } from '@/components/UI/Select'
import type Checkbox from '@/components/UI/Checkbox'
import type Slider from '@/components/UI/Slider'
import type { JSONContent } from '@tiptap/react'
import type React from 'react'
import type { CSSProperties, ComponentType, FunctionComponent, ReactElement, ReactNode } from 'react'

// The colour kind reads no more of a change than the value of its target.
type ColorInputProps = { value?: unknown, onChange?: (event: { target: { value: string } }) => void }

// The number kind reads no more of a change than the number of its target, which is no number when it is emptied.
type NumberInputProps = { value?: unknown, onChange?: (event: { target: { valueAsNumber: number } }) => void }

// The file kind reads no more of a change than the files of its target.
type FileInputProps = { onChange?: (event: { target: { files: File[] | null } }) => void }

// The files kind hands the dropzone the files it holds, and takes the list it gives.
type DropzoneProps = { files: File[], onChange: (files: File[]) => void }

type Hooks = {
    useState: (initial: unknown) => [unknown, (next: unknown) => void],
    useEffect: (run: () => void, dependencies: unknown[]) => void,
}

// The order kind hands the reorderable list what it holds, and takes the order of a drop through `onReorder`.
type ReorderableListProps = {
    items: number[],
    onReorder: (ids: number[]) => void,
    renderItem: (id: number, extras: { handle: ReactNode, index: number }) => ReactNode,
    itemStyle?: CSSProperties,
}

type EditorOptions = {
    content: unknown,
    onCreate?: (created: { editor: { getJSON: () => JSONContent } }) => void,
}

// The in-place text reads no more of a key press than where its form is.
type EditableTextProps = {
    children?: ReactNode,
    onInput?: (text: string) => void,
    onEnter?: (event: { currentTarget: { closest: (selector: string) => { requestSubmit: () => void } | null } }) => void,
}
/** What the tests read of a box, with a change typed as what the kinds read of it. */
type HandedBox = { checked?: boolean, disabled?: boolean, onChange?: (event: { target: { checked: boolean } }) => void }

let mockSelect: SelectPropTypes<string> | undefined
let mockEditableText: EditableTextProps | undefined
let mockColorInput: ColorInputProps | undefined
let mockNumberInput: NumberInputProps | undefined
let mockFileInput: FileInputProps | undefined
let mockDropzone: DropzoneProps | undefined
let mockEditor: EditorOptions | undefined
let mockReorderableList: ReorderableListProps | undefined
let mockHooks: Hooks | undefined
let mockCheckboxes: HandedBox[] = []
let mockSlider: HandedBox | undefined

// A render on the server keeps no state between renders and runs no effect, so the file kind is rendered by
// `renderedAsInPage`, whose hooks stand in for React's while it renders.
jest.mock('react', () => {
    const actual = jest.requireActual<typeof React>('react')
    return {
        ...actual,
        useState: (initial: unknown) => (mockHooks ? mockHooks.useState(initial) : actual.useState(initial)),
        useEffect: (run: () => void, dependencies?: unknown[]) => (
            mockHooks ? mockHooks.useEffect(run, dependencies ?? []) : actual.useEffect(run, dependencies)
        ),
        useLayoutEffect: (run: () => void, dependencies?: unknown[]) => (
            mockHooks ? mockHooks.useEffect(run, dependencies ?? []) : actual.useLayoutEffect(run, dependencies)
        ),
    }
})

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
jest.mock('../../../src/app/_components/UI/NumberInput', () => ({
    __esModule: true,
    default: (props: NumberInputProps) => {
        mockNumberInput = props
        return null
    },
}))
jest.mock('../../../src/app/_components/UI/FileInput', () => ({
    __esModule: true,
    default: (props: FileInputProps) => {
        mockFileInput = props
        return null
    },
}))
jest.mock('../../../src/app/_components/UI/Dropzone', () => ({
    __esModule: true,
    default: (props: DropzoneProps) => {
        mockDropzone = props
        return null
    },
}))
// Typing in place needs a DOM too, so the frame hands over its props and shows the text alone.
jest.mock('../../../src/app/_components/EditableTextField/EditableTextField', () => ({
    EditableText: (props: EditableTextProps) => {
        mockEditableText = props
        return props.children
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
// The editor needs a DOM too, so it is replaced by one that hands over what it is made with.
jest.mock('@tiptap/react', () => ({
    useEditor: (options: EditorOptions) => {
        mockEditor = options
        return null
    },
    EditorContent: () => null,
}))
// Dragging needs a DOM, so the list is replaced by one that hands over its props.
jest.mock('../../../src/app/_components/UI/ReorderableList', () => ({
    __esModule: true,
    default: (props: ReorderableListProps) => {
        mockReorderableList = props
        return null
    },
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

describe('the number kind', () => {
    test('shows its number, and nothing for a number left out or emptied', () => {
        expect(shownNumber(2026)).toBe(2026)
        expect(shownNumber(0)).toBe(0)
        expect(shownNumber(undefined)).toBe('')
        expect(shownNumber(null)).toBe('')
    })

    test('writes the number typed, and none when it is emptied', () => {
        const set = jest.fn<(value: number | null | undefined) => void>()
        renderToStaticMarkup(<kinds.number.Component label="År" field={binding(undefined, set)} />)

        mockNumberInput?.onChange?.({ target: { valueAsNumber: 7 } })
        mockNumberInput?.onChange?.({ target: { valueAsNumber: NaN } })
        expect(set.mock.calls).toEqual([[7], [null]])
    })

    test('emptied, is a change sent as none, where one never touched is left out', () => {
        const store = numberFieldIn({ year: 2026 })
        expect(store.unsaved()).toBe(false)
        expect(store.startSubmit()).toEqual({ year: 2026 })

        const emptied = numberFieldIn({ year: 2026 })
        mockNumberInput?.onChange?.({ target: { valueAsNumber: NaN } })
        expect(emptied.unsaved()).toBe(true)
        expect(emptied.startSubmit()).toEqual({ year: null })

        expect(numberFieldIn({}).startSubmit()).toEqual({})
    })

    test('emptied, is refused with the message of a number left out by a schema that requires it', () => {
        const message = 'Året må fylles ut'
        const schema = z.object({
            year: z.number({ required_error: message }).int()
                .nullable()
                .refine((year): year is number => year !== null, message),
        })
        const store = numberFieldIn({ year: 2026 }, values => checkValues(schema, values))
        mockNumberInput?.onChange?.({ target: { valueAsNumber: NaN } })

        expect(store.startSubmit()).toBeUndefined()
        expect(store.errors('year').map(issue => issue.message)).toEqual([message])
        expect(checkValues(schema, {}).map(issue => issue.message)).toEqual([message])
    })

    function shownNumber(value: unknown) {
        renderToStaticMarkup(<kinds.number.Component label="År" field={binding(value, jest.fn())} />)
        return mockNumberInput?.value
    }

    function numberFieldIn(defaultValues: FormValues, check: (values: FormValues) => ErrorMessage[] = () => []) {
        const OwnStoreContext = createContext<FormStore | null>(null)
        const Field = makeField(OwnStoreContext, kinds)
        const store = createFormStore(check, defaultValues)

        renderToStaticMarkup(
            <OwnStoreContext.Provider value={store}>
                <Field kind="number" name="year" label="År" />
            </OwnStoreContext.Provider>
        )
        // A render on the server runs no effect, so the field is mounted as its effect would.
        store.mount('year', kinds.number.emptyValue)
        return store
    }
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

describe('the file kind', () => {
    const picture = new File(['bilde'], 'promo.png', { type: 'image/png' })
    const requiresPicture = (values: FormValues) => checkValues(z.object({ imageFile: imageFileSchema }), values)

    test('writes the file picked, and nothing when the pick is taken back', () => {
        const set = jest.fn<(value: File | undefined) => void>()
        renderToStaticMarkup(<kinds.file.Component label="Bilde" field={binding(undefined, set)} />)

        mockFileInput?.onChange?.({ target: { files: [picture] } })
        mockFileInput?.onChange?.({ target: { files: [] } })
        expect(set.mock.calls).toEqual([[picture], [undefined]])
    })

    test('untouched, refuses a form whose schema requires the file', () => {
        const store = createFormStore(requiresPicture)
        store.mount('imageFile', kinds.file.emptyValue)

        expect(store.startSubmit()).toBeUndefined()
        expect(store.errors('imageFile').map(issue => issue.message)).toEqual([
            'Filtypen må være en av png, jpeg, heic, avif, webp, svg',
        ])
    })

    test('is empty after a save that keeps the form, unless another file was picked while it was sent', () => {
        const store = createFormStore(requiresPicture)
        store.mount('imageFile', kinds.file.emptyValue)

        store.setValue('imageFile', picture)
        expect(store.startSubmit()).toEqual({ imageFile: picture })
        store.succeed()
        expect(store.value('imageFile')).toBeUndefined()
        expect(store.unsaved()).toBe(false)

        const next = new File(['neste'], 'neste.png', { type: 'image/png' })
        store.clearSuccess()
        store.setValue('imageFile', picture)
        store.startSubmit()
        store.setValue('imageFile', next)
        store.succeed()
        expect(store.value('imageFile')).toBe(next)
        expect(store.unsaved()).toBe(true)
    })

    test('keeps its input while the form holds the file it picked, and mounts it anew when the form drops it', () => {
        const store = createFormStore(requiresPicture)
        store.mount('imageFile', kinds.file.emptyValue)
        const field = renderedAsInPage(store, 'imageFile')
        const mountedFirst = field.key()

        field.pick(picture)
        expect(store.value('imageFile')).toBe(picture)
        expect(field.key()).toBe(mountedFirst)

        store.startSubmit()
        store.succeed()
        expect(field.key()).not.toBe(mountedFirst)
    })

    test('empties a file the form holds that it did not pick, as when it is shown again after it was hidden', () => {
        const store = createFormStore(requiresPicture)
        store.mount('imageFile', kinds.file.emptyValue)
        const hidden = renderedAsInPage(store, 'imageFile')
        hidden.pick(picture)
        hidden.unmount()

        renderedAsInPage(store, 'imageFile')
        expect(store.value('imageFile')).toBeUndefined()
    })

    /**
     * The field as a page renders it: its state is kept between renders, a render that sets it is rendered again
     * before anything is committed, and after a commit each effect whose dependencies changed is run. It is rendered
     * again when the form notifies its path, until it unmounts, and once for all that a pick sets, as React renders
     * once for an event. `key` is what its input is mounted under.
     */
    function renderedAsInPage(store: FormStore, path: string) {
        const picker = called(kinds.file.Component)
        const states = new Map<number, unknown>()
        const committedDependencies = new Map<number, unknown[]>()
        let effects: { at: number, dependencies: unknown[], run?: () => void }[] = []
        let hook = 0
        let stale = true
        let rendering = false
        let picking = false
        let element: ReactNode = null
        const hooks: Hooks = {
            useState: initial => {
                const at = hook++
                if (!states.has(at)) states.set(at, initial)
                return [states.get(at), next => {
                    states.set(at, next)
                    update()
                }]
            },
            useEffect: (run, dependencies) => {
                const at = hook++
                const committed = committedDependencies.get(at)
                const unchanged = committed?.length === dependencies.length
                    && dependencies.every((dependency, index) => Object.is(dependency, committed[index]))
                effects.push({ at, dependencies, run: unchanged ? undefined : run })
            },
        }
        render()
        const unsubscribe = store.subscribeToField(path, update)

        return {
            key: () => (isValidElement(element) ? element.key : null),
            pick: (file: File) => {
                picking = true
                mockFileInput?.onChange?.({ target: { files: [file] } })
                picking = false
                render()
            },
            unmount: unsubscribe,
        }

        function update() {
            stale = true
            if (!rendering && !picking) render()
        }

        function render() {
            rendering = true
            while (stale) {
                stale = false
                hook = 0
                effects = []
                mockHooks = hooks
                const rendered = picker({ label: 'Bilde', field: bindingOf(store, path) })
                mockHooks = undefined
                if (stale) continue
                element = isValidElement(rendered) ? rendered : null
                renderToStaticMarkup(element)
                effects.forEach(({ at, dependencies }) => committedDependencies.set(at, dependencies))
                effects.forEach(({ run }) => run?.())
            }
            rendering = false
        }
    }
})

describe('the files kind', () => {
    const picture = new File(['bilde'], 'promo.png', { type: 'image/png' })
    const other = new File(['annet'], 'annet.png', { type: 'image/png' })

    test('hands the dropzone the files it holds, and nothing that is no file', () => {
        renderToStaticMarkup(<kinds.files.Component label="Bilder" field={binding([picture, 'x'], jest.fn())} />)

        expect(mockDropzone?.files).toEqual([picture])
    })

    test('writes the list the dropzone gives, and leaves the field', () => {
        const happened: unknown[] = []
        renderToStaticMarkup(<kinds.files.Component label="Bilder" field={{
            ...binding<File[]>([], value => happened.push(value)),
            leave: () => happened.push('left'),
        }} />)

        mockDropzone?.onChange([picture, other])
        expect(happened).toEqual([[picture, other], 'left'])
    })

    test('is empty after a save that keeps the form, and holds nothing unsaved', () => {
        const store = createFormStore(() => [])
        store.mount('imageFiles', kinds.files.emptyValue)

        store.setValue('imageFiles', [picture, other])
        store.startSubmit()
        store.succeed()
        expect(store.value('imageFiles')).toStrictEqual([])
        expect(store.unsaved()).toBe(false)
    })

    test('holds no file a save sent when one was removed meanwhile, and keeps one picked meanwhile', () => {
        const picked = new File(['nytt'], 'nytt.png', { type: 'image/png' })
        const store = createFormStore(() => [])
        store.mount('imageFiles', kinds.files.emptyValue)

        store.setValue('imageFiles', [picture, other])
        store.startSubmit()
        store.setValue('imageFiles', [other, picked])
        store.succeed()
        expect(store.value('imageFiles')).toStrictEqual([picked])
        expect(store.unsaved()).toBe(true)
    })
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

describe('the order kind', () => {
    const renderItem = (id: number) => <span>{id}</span>

    test('hands the list the ids in the order the form holds them, and none for a value that is no list', () => {
        renderToStaticMarkup(
            <kinds.order.Component label="Rekkefølge" field={binding([3, 1, 2], jest.fn())} renderItem={renderItem} />
        )
        expect(mockReorderableList?.items).toEqual([3, 1, 2])
        expect(mockReorderableList?.renderItem).toBe(renderItem)

        renderToStaticMarkup(
            <kinds.order.Component label="Rekkefølge" field={binding(undefined, jest.fn())} renderItem={renderItem} />
        )
        expect(mockReorderableList?.items).toEqual([])
    })

    test('hands the list the style of each item', () => {
        const itemStyle = { gridTemplateColumns: '1.5rem 1fr' }
        renderToStaticMarkup(<kinds.order.Component
            label="Rekkefølge"
            field={binding([1, 2], jest.fn())}
            renderItem={renderItem}
            itemStyle={itemStyle}
        />)
        expect(mockReorderableList?.itemStyle).toBe(itemStyle)
    })

    test('draws only the ids shown, and writes a drop among them with the others in their places', () => {
        const set = jest.fn<(value: number[] | undefined) => void>()
        renderToStaticMarkup(<kinds.order.Component
            label="Rekkefølge"
            field={binding([1, 2, 3, 4, 5], set)}
            renderItem={renderItem}
            shown={[1, 3, 5]}
        />)
        expect(mockReorderableList?.items).toEqual([1, 3, 5])

        mockReorderableList?.onReorder([5, 1, 3])
        expect(set.mock.calls).toEqual([[[5, 2, 1, 4, 3]]])
    })

    test('in a form that saves itself, saves the order of a drop at once and not a second after it', () => {
        const OwnStoreContext = createContext<FormStore | null>(null)
        const Field = makeField(OwnStoreContext, kinds)
        const save = jest.fn<(values: FormValues) => Promise<ErrorMessage[]>>(() => Promise.resolve([]))
        const store = createFormStore(() => [], { committeeIds: [1, 2, 3] }, { delayMs: 1000, save })

        renderToStaticMarkup(
            <OwnStoreContext.Provider value={store}>
                <Field kind="order" name="committeeIds" label="Rekkefølge" renderItem={renderItem} />
            </OwnStoreContext.Provider>
        )
        // A render on the server runs no effect, so the field is mounted as its effect would.
        store.mount('committeeIds', kinds.order.emptyValue)
        mockReorderableList?.onReorder([2, 1, 3])

        expect(save.mock.calls).toEqual([[{ committeeIds: [2, 1, 3] }]])
    })
})

describe('the in-place text kind', () => {
    test('shows the text it holds in the element it is given', () => {
        const rendered = renderToStaticMarkup(
            <kinds.inPlaceText.Component label="Navn" field={binding('Hytta', jest.fn())} as="h1" className="title" />
        )
        expect(rendered).toBe('<h1 class="title">Hytta</h1>')
    })

    test('writes what is typed', () => {
        const set = jest.fn<(value: string | undefined) => void>()
        renderToStaticMarkup(<kinds.inPlaceText.Component label="Navn" field={binding('Hytta', set)} />)

        mockEditableText?.onInput?.('Hytta på fjellet')
        expect(set.mock.calls).toEqual([['Hytta på fjellet']])
    })

    test('submits its form on Enter once the text is typed in, also the first text typed back after a save', () => {
        let value = 'Hytta'
        const field = { ...binding(value, jest.fn()), get value() {
            return value
        } }
        const requestSubmit = jest.fn()
        const pressEnter = () => mockEditableText?.onEnter?.({
            currentTarget: { closest: selector => (selector === 'form' ? { requestSubmit } : null) },
        })
        const type = (text: string) => {
            mockEditableText?.onInput?.(text)
            value = text
        }
        renderToStaticMarkup(<kinds.inPlaceText.Component label="Navn" field={field} />)

        pressEnter()
        expect(requestSubmit).not.toHaveBeenCalled()
        type('Hytta på fjellet')
        pressEnter()
        expect(requestSubmit).toHaveBeenCalledTimes(1)
        // The save leaves the field as it is, so what it holds is now what is saved.
        type('Hytta')
        pressEnter()
        expect(requestSubmit).toHaveBeenCalledTimes(2)
    })
})

describe('a kind that carries its label', () => {
    test('hands its component the label it carries when the field gives none, and the field\'s when it gives one', () => {
        const OwnStoreContext = createContext<FormStore | null>(null)
        const labelled = defineKind.controlled<{ writes: string, props: Record<never, never> }>(
            '',
            ({ label }) => <span>{label}</span>,
            { label: 'Båret' },
        )
        const Field = makeField(OwnStoreContext, { ...kinds, labelled })
        const store = createFormStore(() => [], { note: '' })
        const rendered = (field: ReactElement) => renderToStaticMarkup(
            <OwnStoreContext.Provider value={store}>{field}</OwnStoreContext.Provider>
        )

        expect(rendered(<Field kind="labelled" name="note" />)).toContain('<span>Båret</span>')
        expect(rendered(<Field kind="labelled" name="note" label="Eget" />)).toContain('<span>Eget</span>')
    })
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

function bindingOf(store: FormStore, path: string) {
    return {
        name: path,
        value: store.value(path),
        set: (value: unknown) => store.setValue(path, value),
        setReader: (read: () => unknown) => store.setReader(path, read),
        startFromReader: (read: () => unknown) => store.startFromReader(path, read),
        setShown: (value: unknown) => store.setShown(path, value),
        leave: () => store.leave(path),
    }
}

/** The component as React renders a function component, by calling it. */
function called<Props>(component: ComponentType<Props>) {
    if (isFunctionComponent(component)) return component
    throw new Error('A class component is not rendered by calling it')
}

function isFunctionComponent<Props>(component: ComponentType<Props>): component is FunctionComponent<Props> {
    return !(component.prototype instanceof Component)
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

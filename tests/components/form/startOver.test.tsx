import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { defineKind } from '@/components/Form/Kinds/kind'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { createContext, isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { z } from 'zod'
import type * as FormStoreModule from '@/components/Form/formStore'
import type { FormStore } from '@/components/Form/formStore'
import type { FormMembers } from '@/components/Form/MakeForm'
import type { SpecsOf } from '@/components/Form/Kinds/kind'
import type { kinds as everyKind } from '@/components/Form/Kinds/kinds'
import type { ReactElement, ReactNode } from 'react'

type ReorderableListProps = { items: number[] }

const mockSignedOut = { loading: false, session: Session.empty() }
let mockStore: FormStore | undefined
let mockReorderableList: ReorderableListProps | undefined
let handedField: unknown

// The session and the router are read from providers a page has, so a form here is given them by mocks. What
// renders a form is imported after them, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
// A render on the server keeps no state, so each render of a test's form is given the one store, as a page's is.
jest.mock('../../../src/app/_components/Form/formStore', () => {
    const actual = jest.requireActual<typeof FormStoreModule>('../../../src/app/_components/Form/formStore')
    return {
        ...actual,
        createFormStore: (...args: Parameters<typeof actual.createFormStore>) => {
            mockStore ??= actual.createFormStore(...args)
            return mockStore
        },
    }
})
// Dragging needs a DOM, so the list is replaced by one that hands over its props.
jest.mock('../../../src/app/_components/UI/ReorderableList', () => ({
    __esModule: true,
    default: (props: ReorderableListProps) => {
        mockReorderableList = props
        return null
    },
}))
const loadingForm = Promise.all([
    import('@/components/Form/MakeForm'),
    import('@/components/Form/Field'),
    import('@/components/Form/Kinds/kinds'),
    import('@/components/Form/formStore'),
])
let form: Awaited<typeof loadingForm>

beforeAll(async () => {
    form = await loadingForm
})

beforeEach(() => {
    mockStore = undefined
})

const schema = z.object({ title: z.string(), start: z.date(), ids: z.array(z.number()) })
type Values = z.input<typeof schema>
const renderItem = (id: number) => <span>{id}</span>
const startsFrom = defineKind.uncontrolled<{ writes: string, props: Record<never, never> }>('', ({ field }) => {
    handedField = field
    return null
})
const shows = defineKind.controlled<{ writes: string, props: Record<never, never> }>('', ({ field }) => {
    handedField = field
    return null
})

describe('a form that starts over', () => {
    test('makes nothing anew under it that is no field, such as an inner submitter with what it holds unsaved', () => {
        const { Mount: InnerForm } = form[0].makeForm<{ text: string }, SpecsOf<typeof everyKind>, never>({
            dataSchema: z.object({ text: z.string() }),
        })
        const inner = <InnerForm
            capability={savedBy(z.object({ text: z.string() }))}
            side={{ defaultValues: { text: 'Hei' } }}
            values={{}}
        />
        const made = madeForm(() => <div><RemembersWhatItWasGiven />{inner}</div>)
        const rendered = () => formOf(made, { title: 'Julebord', ids: [1, 2, 3] })
        const keysToChild = keysTo(rendered(), RemembersWhatItWasGiven)
        const keysToInner = keysTo(rendered(), InnerForm)
        const store = heldStore()
        expect(keysToChild).toBeDefined()
        expect(keysToInner).toBeDefined()

        store.setValue('title', 'Sommerfest')
        store.discard()
        store.refuse([{ message: 'Nei' }])
        store.takeDefaults({ title: 'Vårfest', ids: [1, 2] })

        expect(store.generation()).toBe(3)
        expect(keysTo(rendered(), RemembersWhatItWasGiven)).toEqual(keysToChild)
        expect(keysTo(rendered(), InnerForm)).toEqual(keysToInner)
    })

    test('makes anew an uncontrolled kind\'s component, handed what the form started over to and its own members', () => {
        const store = form[3].createFormStore(() => [], { title: 'Julebord' })
        const title = () => inputOf(store, { kind: 'startsFrom', name: 'title', label: 'Tittel' })
        const firstKey = title().key

        store.setValue('title', 'Sommerfest')
        expect(title().key).toBe(firstKey)
        store.discard()

        expect(title().key).not.toBe(firstKey)
        expect(fieldHandedBy(title())).toEqual({
            initialValue: 'Julebord',
            members: ['initialValue', 'leave', 'name', 'set', 'setReader', 'startFromReader'],
        })
    })

    test('keeps a controlled kind\'s component, handed the value the form started over to and its own members', () => {
        const store = form[3].createFormStore(() => [], { title: 'Julebord' })
        const title = () => inputOf(store, { kind: 'shows', name: 'title', label: 'Tittel' })
        const firstKey = title().key

        store.setValue('title', 'Sommerfest')
        store.discard()

        expect(title().key).toBe(firstKey)
        expect(fieldHandedBy(title())).toEqual({ value: 'Julebord', members: ['leave', 'name', 'set', 'setShown', 'value'] })
    })

    test('keeps an order field and the list of its items, which shows the order started over to', () => {
        let Field: unknown
        const made = madeForm(members => {
            Field = members.Field
            return <members.Field kind="order" name="ids" label="Rekkefølge" renderItem={renderItem} />
        })
        const rendered = () => formOf(made, { ids: [1, 2, 3] })
        const keysToField = keysTo(rendered(), Field)
        const store = heldStore()
        const order = () => inputOf(store, { kind: 'order', name: 'ids', label: 'Rekkefølge', renderItem })
        const firstKey = order().key

        store.setValue('ids', [3, 1, 2])
        expect(listedBy(order())).toEqual([3, 1, 2])
        store.refuse([{ message: 'Rekkefølgen ble ikke lagret.' }])

        expect(store.generation()).toBe(1)
        expect(keysTo(rendered(), Field)).toEqual(keysToField)
        expect(order().key).toBe(firstKey)
        expect(listedBy(order())).toEqual([1, 2, 3])
    })
})

/** A capability of everyone, whose action saves whatever it is given. */
function savedBy<Data>(data: z.ZodType<unknown, z.ZodTypeDef, Data>) {
    return {
        authorizer: Require.nothing(),
        implementationParams: undefined,
        params: undefined,
        data,
        action: () => Promise.resolve({ success: true as const, data: undefined }),
    }
}

function RemembersWhatItWasGiven() {
    return null
}

/** A form that saves itself and puts back what it started from when a save is refused. */
function madeForm(body: (members: FormMembers<Values, SpecsOf<typeof everyKind>, unknown>) => ReactNode) {
    return form[0].makeForm<Values, SpecsOf<typeof everyKind>, never>(
        { dataSchema: schema, revertToDefaultsOnError: true },
        body,
    )
}

/** What the form renders where it is mounted, below what presents it to those who may. */
function formOf({ Mount }: ReturnType<typeof madeForm>, defaultValues: Partial<Values>) {
    const presented = elementOf(() => Mount({
        capability: savedBy(schema), side: { autosave: true, defaultValues }, values: {},
    }))
    const mounted = propOf(presented, 'children')
    if (!isValidElement(mounted) || typeof mounted.type !== 'function') throw new Error('The mount presented no form.')
    const { type, props } = mounted
    return elementOf(() => {
        const rendered: unknown = Reflect.apply(type, undefined, [props])
        return isValidElement(rendered) ? rendered : null
    })
}

function heldStore() {
    if (!mockStore) throw new Error('No form has made its store yet.')
    return mockStore
}

/** The element of the kind's component that a field of the form of `store` renders now. */
function inputOf(store: FormStore, props: FieldProps) {
    const [, { makeField }, { kinds }] = form
    const OwnStoreContext = createContext<FormStore | null>(null)
    const Field = makeField(OwnStoreContext, { ...kinds, startsFrom, shows })
    const slot = elementOf(() => Field(props), children => (
        <OwnStoreContext.Provider value={store}>{children}</OwnStoreContext.Provider>
    ))
    const input = propOf(slot, 'input')
    if (!isValidElement(input)) throw new Error('The field rendered no component of its kind.')
    return input
}

type FieldProps =
    | { kind: 'startsFrom' | 'shows', name: string, label: string }
    | { kind: 'order', name: string, label: string, renderItem: (id: number) => ReactNode }

/** What the component of a kind is handed of its value, and what else of the field, when its element is rendered. */
function fieldHandedBy(input: ReactElement) {
    handedField = undefined
    renderToStaticMarkup(input)
    const field = handedField
    if (typeof field !== 'object' || field === null) throw new Error('The kind was handed no field.')
    return {
        ...('initialValue' in field ? { initialValue: field.initialValue } : {}),
        ...('value' in field ? { value: field.value } : {}),
        members: Object.keys(field).sort(),
    }
}

/** The ids the order kind hands its list, when its element is rendered. */
function listedBy(input: ReactElement) {
    renderToStaticMarkup(input)
    return mockReorderableList?.items
}

/** The element a component gives, rendered where `around` places it, so that its hooks are run as React runs them. */
function elementOf(render: () => ReactNode, around: (children: ReactNode) => ReactNode = children => children) {
    let element: ReactNode = null
    renderToStaticMarkup(around(<Probe />))
    if (!isValidElement(element)) throw new Error('The component gave no element.')
    return element

    function Probe() {
        element = render()
        return null
    }
}

/** The keys from an element down to the first element of `type` below it, that one's included. */
function keysTo(node: unknown, type: unknown): (string | null)[] | undefined {
    if (Array.isArray(node)) return node.map(child => keysTo(child, type)).find(keys => keys !== undefined)
    if (!isValidElement(node)) return undefined
    if (node.type === type) return [node.key]
    const below = keysTo(propOf(node, 'children'), type)
    return below && [node.key, ...below]
}

function propOf(element: ReactElement, name: string): unknown {
    const { props } = element
    return typeof props === 'object' && props !== null ? Reflect.get(props, name) : undefined
}

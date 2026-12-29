import { Session } from '@/auth/session/Session'
import { createFormStore } from '@/components/Form/formStore'
import { textPicker } from '@/lib/languages'
import { createActionError } from '@/services/actionError'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act, createContext } from 'react'
import { createRoot } from 'react-dom/client'
import type { FormStore } from '@/components/Form/formStore'
import type { PropTypes as SelectPropTypes } from '@/components/UI/Select'
import type { License } from '@/prisma-generated-pn-types'
import type { ActionReturn } from '@/services/actionTypes'

const licenses: License[] = [
    { id: 4, name: 'CC BY 4.0', link: 'https://creativecommons.org/licenses/by/4.0/' },
    { id: 2, name: 'CC BY-SA 4.0', link: 'https://creativecommons.org/licenses/by-sa/4.0/' },
]

const mockReadAll = jest.fn<() => Promise<ActionReturn<License[]>>>()
const mockSession = { loading: false, session: Session.empty() }
let mockSelect: SelectPropTypes<string> | undefined

// The kind reads with the real hook and the action alone is replaced. The select hands over its props, since the
// document here takes no input. The field is imported after the mocks, since an import at the top is run before them.
jest.mock('../../../src/app/_capabilities/licenses/actions', () => ({ readAllLicensesAction: () => mockReadAll() }))
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../../src/app/_components/UI/Select', () => ({
    SelectString: (props: SelectPropTypes<string>) => {
        mockSelect = props
        return null
    },
}))
const loading = Promise.all([import('@/components/Form/Field'), import('@/components/Form/Kinds/kinds')])
const OwnStoreContext = createContext<FormStore | null>(null)
let Field: ReturnType<typeof makeFieldOf>

beforeAll(async () => {
    Field = makeFieldOf(await loading)
})

beforeEach(() => {
    mockReadAll.mockReset()
    mockSession.loading = false
    mockSelect = undefined
})

describe('the license kind', () => {
    test('lists no license first and then the licenses as they are read, and writes the one picked', async () => {
        mockReadAll.mockResolvedValue({ success: true, data: licenses })
        const store = createFormStore(() => [], { imageLicenseId: null })
        await rendered(store)

        expect(shown()).toEqual({ options: ['Ingen lisens', 'CC BY 4.0', 'CC BY-SA 4.0'], selected: 'Ingen lisens' })
        expect(store.unsaved()).toBe(false)

        await act(() => Promise.resolve(mockSelect?.onChange?.('2')))
        expect(shown().selected).toBe('CC BY-SA 4.0')
        expect(store.startSubmit()).toEqual({ imageLicenseId: 2 })
    })

    test('shows "Ingen lisens" alone until they are read, while a save sends the license held', async () => {
        const answer = answeredLater()
        const store = createFormStore(() => [], { imageLicenseId: 2 })
        await rendered(store)

        expect(shown()).toEqual({ options: ['Ingen lisens'], selected: 'Ingen lisens' })
        expect(store.startSubmit()).toEqual({ imageLicenseId: 2 })
        store.succeed()

        await act(() => Promise.resolve(answer({ success: true, data: licenses })))
        expect(shown().selected).toBe('CC BY-SA 4.0')
        expect(store.value('imageLicenseId')).toBe(2)
        expect(store.unsaved()).toBe(false)
    })

    test('holds none, before and after they are read, in a form given no value', async () => {
        const answer = answeredLater()
        const store = createFormStore(() => [])
        await rendered(store)
        expect(store.value('imageLicenseId')).toBeNull()

        await act(() => Promise.resolve(answer({ success: true, data: licenses })))
        expect(store.startSubmit()).toEqual({ imageLicenseId: null })
        expect(shown().selected).toBe('Ingen lisens')
    })

    test('keeps "Ingen lisens" and the license held when the read is refused or fails', async () => {
        const failures = [
            () => Promise.resolve(createActionError('UNAUTHORIZED')),
            () => Promise.reject(new Error('Ingen forbindelse')),
        ]
        for (const fail of failures) {
            mockReadAll.mockReset()
            mockReadAll.mockImplementation(fail)
            const store = createFormStore(() => [], { imageLicenseId: 2 })
            await rendered(store)

            expect(mockReadAll).toHaveBeenCalledTimes(1)
            expect(shown()).toEqual({ options: ['Ingen lisens'], selected: 'Ingen lisens' })
            expect(store.unsaved()).toBe(false)
            expect(store.startSubmit()).toEqual({ imageLicenseId: 2 })
        }
    })

    test('reads them once, when the session has loaded, however often it renders', async () => {
        mockReadAll.mockResolvedValue({ success: true, data: licenses })
        mockSession.loading = true
        const store = createFormStore(() => [], { imageLicenseId: 2 })
        const render = await rendered(store)
        expect(mockReadAll).not.toHaveBeenCalled()

        mockSession.loading = false
        await render()
        await render()
        await act(() => Promise.resolve(store.setValue('imageLicenseId', 4)))
        store.discard()
        await render()
        expect(mockReadAll).toHaveBeenCalledTimes(1)
        expect(shown().selected).toBe('CC BY-SA 4.0')
    })
})

/** The read of the licenses, answered by the test when it calls what this gives. */
function answeredLater() {
    let answer: (result: ActionReturn<License[]>) => void = () => undefined
    mockReadAll.mockReturnValue(new Promise(resolve => {
        answer = resolve
    }))
    return (result: ActionReturn<License[]>) => answer(result)
}

/** What the select shows, as its options' labels and that of the one selected. */
function shown() {
    const pickText = textPicker('nb')
    const options = mockSelect?.options ?? []
    const value = mockSelect && 'value' in mockSelect ? mockSelect.value : undefined
    return {
        options: options.map(option => pickText(option.label)),
        selected: pickText(options.find(option => option.value === value)?.label),
    }
}

/** Renders the field of a form with this store in a root that runs effects, and gives what renders it again. */
async function rendered(store: FormStore) {
    const document = elementsOnlyDocument()
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, window: document.defaultView })
    if (!isElement(document.body)) throw new Error('The body is no element.')
    const root = createRoot(document.body)
    // An act given a function that returns no promise is not awaited, and its effects run after it.
    const render = () => act(() => Promise.resolve(root.render(
        <OwnStoreContext.Provider value={store}>
            <Field kind="license" name="imageLicenseId" label="Lisens" />
        </OwnStoreContext.Provider>
    )))
    await render()
    return render
}

function makeFieldOf([{ makeField }, { kinds }]: Awaited<typeof loading>) {
    return makeField(OwnStoreContext, kinds)
}

/** Whether a node is an element as React reads one, which is all of an element it reads here. */
function isElement(node: unknown): node is Element {
    return typeof node === 'object' && node !== null && 'nodeType' in node && node.nodeType === 1
}

/** A document that holds only what a field with no input needs, since the tests have no browser. */
function elementsOnlyDocument() {
    const view = { HTMLIFrameElement: class {} }
    const document = {
        nodeType: 9,
        defaultView: view,
        activeElement: null,
        addEventListener: () => undefined,
        createTextNode: (text: string) => ({ nodeType: 3, nodeValue: text }),
        createElement: elementNode,
        createElementNS: (_: string, nodeName: string) => elementNode(nodeName),
        body: elementNode('body'),
    }
    Object.assign(view, { document })
    return document

    function elementNode(nodeName: string) {
        return {
            nodeType: 1,
            nodeName: nodeName.toUpperCase(),
            tagName: nodeName.toUpperCase(),
            style: { setProperty: () => undefined },
            get ownerDocument(): unknown {
                return document
            },
            namespaceURI: 'http://www.w3.org/1999/xhtml',
            addEventListener: () => undefined,
            setAttribute: () => undefined,
            removeAttribute: () => undefined,
            appendChild: () => undefined,
            insertBefore: () => undefined,
            removeChild: () => undefined,
            textContent: '',
        }
    }
}

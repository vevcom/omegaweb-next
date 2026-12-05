import { Session } from '@/auth/session/Session'
import { EditModeContext } from '@/contexts/EditMode'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type * as FormStoreModule from '@/components/Form/Declared/formStore'
import type { FormStore } from '@/components/Form/Declared/formStore'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type { FormEvent, ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockStores: FormStore[] = []
const mockForms: { onSubmit: (event: Pick<FormEvent, 'preventDefault'>) => Promise<void> }[] = []

// The session and the router are read from providers a page has, so a form here is given them by mocks, and its
// action is called with the session of a visitor. What renders a form is imported after them, since an import at
// the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
// Each form's store is taken as it is made, and each <form>'s props as it is rendered, for the test to do what a
// field and a press of the button would, since the document here takes no input.
jest.mock('../../../src/app/_components/Form/Declared/formStore', () => {
    const actual = jest.requireActual<typeof FormStoreModule>('../../../src/app/_components/Form/Declared/formStore')
    return {
        ...actual,
        createFormStore: (...args: Parameters<typeof actual.createFormStore>) => {
            const store = actual.createFormStore(...args)
            mockStores.push(store)
            return store
        },
    }
})
jest.mock('react/jsx-runtime', () => {
    const actual = jest.requireActual<typeof JsxRuntime>('react/jsx-runtime')
    return {
        ...actual,
        jsx: (...args: Parameters<typeof actual.jsx>) => actual.jsx(...mockTakingForms(args)),
        jsxs: (...args: Parameters<typeof actual.jsxs>) => actual.jsxs(...mockTakingForms(args)),
    }
})
jest.mock('react/jsx-dev-runtime', () => {
    const actual = jest.requireActual<typeof JsxDevRuntime>('react/jsx-dev-runtime')
    return { ...actual, jsxDEV: (...args: Parameters<typeof actual.jsxDEV>) => actual.jsxDEV(...mockTakingForms(args)) }
})
const loading = Promise.all([import('./submitterFixtures'), import('@/components/Form/Declared/Form')])
let fixtures: Awaited<typeof loading>[0]
let Form: Awaited<typeof loading>[1]['Form']

beforeAll(async () => {
    const [loadedFixtures, loadedForm] = await loading
    fixtures = loadedFixtures
    Form = loadedForm.Form
})

beforeEach(() => {
    mockStores.length = 0
    mockForms.length = 0
    fixtures.probes.mounted = 0
    fixtures.probes.unmounted = 0
    fixtures.received.create.length = 0
})

describe('a form mounted again with other values', () => {
    test('a plain one is made anew by its params, and keeps its state as its rule\'s data and props change', async () => {
        const { ProbedSubmitter, probes } = fixtures
        const page = mounted()
        const form = (id: number, by: string, label: string) => (
            <Form.Form
                submitter={ProbedSubmitter}
                params={{ id }}
                authorizerData={{ allowed: true, by }}
                props={{ label }}
                submitButton={false}
            />
        )

        await page.render(form(1, 'a', 'Først'))
        expect([page.text(), probes.mounted, mockStores.length]).toEqual(['Først', 1, 1])

        await page.render(form(1, 'b', 'Først'))
        await page.render(form(1, 'b', 'Så'))
        expect([page.text(), probes.mounted, probes.unmounted, mockStores.length]).toEqual(['Så', 1, 0, 1])

        await page.render(form(2, 'b', 'Så'))
        expect([probes.mounted, probes.unmounted, mockStores.length]).toEqual([2, 1, 2])
    })

    test('a bound one is made anew by its params and implementation params, and keeps its state otherwise', async () => {
        const { ownerSubmitters, probes } = fixtures
        const page = mounted()
        const form = (noteId: number, ownerId: number, by: string, label: string) => {
            const bound = Form.boundSubmitters(ownerSubmitters, {
                implementationParams: { ownerId },
                authorizerData: { notes: {
                    update: { allowed: true },
                    destroy: { allowed: true },
                    probed: { allowed: true, by },
                } },
            })
            return <Form.Form
                submitter={Form.under(Form.under(bound, 'notes'), 'probed')}
                params={{ noteId }}
                props={{ label }}
                submitButton={false}
            />
        }

        await page.render(form(1, 1, 'a', 'Først'))
        await page.render(form(1, 1, 'b', 'Så'))
        expect([page.text(), probes.mounted, probes.unmounted, mockStores.length]).toEqual(['Så', 1, 0, 1])

        await page.render(form(1, 2, 'b', 'Så'))
        expect([probes.mounted, probes.unmounted, mockStores.length]).toEqual([2, 1, 2])

        await page.render(form(2, 2, 'b', 'Så'))
        expect([probes.mounted, probes.unmounted, mockStores.length]).toEqual([3, 2, 3])
    })
})

describe('a step and a result in the body', () => {
    test('a step that refuses before the save sends nothing, and its message is the form\'s error', async () => {
        const { CreateSubmitter, received } = fixtures
        const page = mounted()
        await page.render(<Form.Form
            submitter={CreateSubmitter}
            props={{ beforeSave: () => 'Ikke nå' }}
            navigateWith="/steder"
            submitButton={false}
        />)

        await act(() => typedAndSubmitted({ name: 'b' }))
        expect(received.create).toEqual([])
        expect(mockStores[0].generalErrors()).toEqual([{ message: 'Ikke nå' }])
    })

    test('a step given the values lets the save through, and the result shows what the action gave', async () => {
        const { CreateSubmitter, received } = fixtures
        const beforeSave = jest.fn<(values: { name: string }) => undefined>(() => undefined)
        const page = mounted()
        const form = (
            <Form.Form submitter={CreateSubmitter} props={{ beforeSave }} navigateWith="/steder" submitButton={false} />
        )
        await page.render(form)
        expect(page.text()).toContain('Ingen ennå')

        // The check mark of a submit and its navigation wait on timers, which would outlast the test.
        jest.useFakeTimers()
        await act(() => typedAndSubmitted({ name: 'b' }))
        jest.clearAllTimers()
        jest.useRealTimers()

        expect(beforeSave).toHaveBeenCalledWith({ name: 'b' })
        expect(received.create).toEqual([{ name: 'b' }])
        expect(page.text()).toContain('nøkkel b')
    })
})

describe('a form shown in edit mode', () => {
    test('registers while its rule passes, from the mount to the unmount, and not while it refuses', async () => {
        const { RenameSubmitter } = fixtures
        const forms: Record<string, (allowed: boolean) => ReactNode> = {
            'plain form': allowed => (
                <Form.Form submitter={RenameSubmitter} params={{ id: 1 }} authorizerData={{ allowed }} editMode />
            ),
            'bound form': allowed => <Form.Form submitter={boundNote(allowed)} params={{ noteId: 1 }} editMode />,
            editable: allowed => <Form.Editable submitter={boundNote(allowed)}>Innhold</Form.Editable>,
        }

        for (const [what, form] of Object.entries(forms)) {
            const registered = new Set<string>()
            const page = mounted(registered)

            await page.render(form(false))
            expect([what, registered.size]).toEqual([what, 0])
            await page.render(form(true))
            expect([what, registered.size]).toEqual([what, 1])
            await page.render(form(false))
            expect([what, registered.size]).toEqual([what, 0])
            await page.render(form(true))
            expect([what, registered.size]).toEqual([what, 1])
            await page.render(null)
            expect([what, registered.size]).toEqual([what, 0])
        }
    })

    test('Form.Allowed never registers', async () => {
        const { RenameSubmitter } = fixtures
        const registered = new Set<string>()
        const page = mounted(registered)

        await page.render(<>
            <Form.Allowed submitter={RenameSubmitter} authorizerData={{ allowed: true }}>Knappen</Form.Allowed>
            <Form.Allowed submitter={boundNote(true)}>Knappen</Form.Allowed>
        </>)
        expect([page.text(), registered.size]).toEqual(['KnappenKnappen', 0])
    })
})

/** The owner's submitter of a note's update, bound with a rule's data that lets the viewer in or not. */
function boundNote(allowed: boolean) {
    const bound = Form.boundSubmitters(fixtures.ownerSubmitters, {
        implementationParams: { ownerId: 1 },
        authorizerData: { notes: { update: { allowed }, destroy: { allowed }, probed: { allowed } } },
    })
    return Form.under(Form.under(bound, 'notes'), 'update')
}

/** Mounts the given values in the first form, as its fields would, and presses its button. */
async function typedAndSubmitted(values: Record<string, string>) {
    const [store] = mockStores
    for (const [name, value] of Object.entries(values)) {
        store.mount(name, '')
        store.setValue(name, value)
    }
    await mockForms[0].onSubmit({ preventDefault: () => undefined })
}

/**
 * A root that runs effects, with edit mode off and what registers with it kept in `registered`, rendered into a node
 * of a document that holds only what a form with no input and its text need, since the tests have no browser.
 */
function mounted(registered = new Set<string>()) {
    const document = elementsOnlyDocument()
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, window: document.defaultView })
    if (!isElement(document.body)) throw new Error('The body is no element.')
    const root = createRoot(document.body)
    return {
        render: async (children: ReactNode) => {
            // An act given a function that returns no promise is not awaited, and its effects run after it.
            await act(() => Promise.resolve(root.render(<EditModeContext.Provider value={{
                editMode: false,
                setEditMode: () => undefined,
                somethingToEdit: registered.size > 0,
                addEditableContent: key => registered.add(key),
                removeEditableContent: key => registered.delete(key),
            }}>{children}</EditModeContext.Provider>)))
        },
        text: () => textOf(document.body),
    }
}

type FakeNode = { nodeType: number, nodeValue?: string, children?: FakeNode[] }

/** Whether a node is an element as React reads one, which is all of an element it reads here. */
function isElement(node: unknown): node is Element {
    return typeof node === 'object' && node !== null && 'nodeType' in node && node.nodeType === 1
}

function textOf(node: FakeNode): string {
    return node.nodeType === 3 ? node.nodeValue ?? '' : (node.children ?? []).map(textOf).join('')
}

function elementsOnlyDocument() {
    const view = { HTMLIFrameElement: class {} }
    const document = {
        nodeType: 9,
        defaultView: view,
        activeElement: null,
        addEventListener: () => undefined,
        createTextNode: (text: string) => ({ nodeType: 3, nodeValue: text }),
        createElement: (nodeName: string) => elementNode(nodeName.toUpperCase()),
        createElementNS: (_: string, nodeName: string) => elementNode(nodeName),
        body: elementNode('BODY'),
    }
    Object.assign(view, { document })
    return document

    function elementNode(nodeName: string) {
        const children: FakeNode[] = []
        return {
            nodeType: 1,
            nodeName,
            tagName: nodeName,
            children,
            style: { setProperty: () => undefined },
            get ownerDocument(): unknown {
                return document
            },
            namespaceURI: 'http://www.w3.org/1999/xhtml',
            onclick: null,
            addEventListener: () => undefined,
            setAttribute: () => undefined,
            removeAttribute: () => undefined,
            appendChild: (child: FakeNode) => children.push(child),
            insertBefore: (child: FakeNode, before: FakeNode) => children.splice(children.indexOf(before), 0, child),
            removeChild: (child: FakeNode) => children.splice(children.indexOf(child), 1),
            set textContent(text: string) {
                children.length = 0
                if (text !== '') children.push({ nodeType: 3, nodeValue: text })
            },
        }
    }
}

function mockTakingForms<Args extends unknown[]>(args: Args): Args {
    const [type, props] = args
    if (type === 'form' && hasSubmit(props)) mockForms.push(props)
    return args
}

function hasSubmit(props: unknown): props is (typeof mockForms)[number] {
    return typeof props === 'object' && props !== null && 'onSubmit' in props && typeof props.onSubmit === 'function'
}

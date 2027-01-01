import { Session } from '@/auth/session/Session'
import { EditModeContext } from '@/contexts/EditMode'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { actionErrorText, createActionError } from '@/services/actionError'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type * as FormStoreModule from '@/components/Form/formStore'
import type { FormStore } from '@/components/Form/formStore'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockStores: FormStore[] = []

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
// The end of a list is always in view.
jest.mock('react-intersection-observer', () => ({ useInView: () => [() => undefined, true] }))
// Each form's store is taken as it is made, for the test to type in it as a field would.
jest.mock('../../../src/app/_components/Form/formStore', () => {
    const actual = jest.requireActual<typeof FormStoreModule>('../../../src/app/_components/Form/formStore')
    return {
        ...actual,
        createFormStore: (...args: Parameters<typeof actual.createFormStore>) => {
            const store = actual.createFormStore(...args)
            mockStores.push(store)
            return store
        },
    }
})
const loading = Promise.all([
    import('./boundFixtures'),
    import('@/components/Form/Form'),
    import('@/components/Submitter/Submitter'),
])
let fixtures: Awaited<typeof loading>[0]
let Form: Awaited<typeof loading>[1]['Form']
let Submitter: Awaited<typeof loading>[2]['Submitter']

beforeAll(async () => {
    const [loadedFixtures, loadedForm, loadedSubmitter] = await loading
    fixtures = loadedFixtures
    Form = loadedForm.Form
    Submitter = loadedSubmitter.Submitter
})

beforeEach(() => {
    mockStores.length = 0
    fixtures.probes.mounted = 0
    fixtures.probes.unmounted = 0
    fixtures.probes.runs.clear()
    fixtures.probes.pagesRead = 0
    fixtures.probes.refusedPage = null
})

// Submitter.bind and Submitter.setCapability are called at every render here, as a component calls them, and make no
// component.
describe('a bound form rendered again', () => {
    test('a plain one keeps what was typed as authorizer data and props change, and is made anew by params', async () => {
        const { ProbedSubmitter, probes } = fixtures
        const page = mounted()
        const form = (id: number, by: string, label: string) => <Form.Form
            submitter={Submitter.bind(ProbedSubmitter, { params: { id }, authorizerData: { allowed: true, by } })}
            props={{ label }}
            submitButton={false}
        />

        await page.render(form(1, 'a', 'Først'))
        await typed('name', 'skrevet')
        await page.render(form(1, 'b', 'Så'))
        expect([page.text(), probes.mounted, probes.unmounted, mockStores.length]).toEqual(['Så', 1, 0, 1])
        expect(mockStores[0].value('name')).toBe('skrevet')

        await page.render(form(2, 'b', 'Så'))
        expect([probes.mounted, probes.unmounted, mockStores.length]).toEqual([2, 1, 2])
    })

    test('an implemented one is made anew by its params and implementation params, and keeps the rest', async () => {
        const { ProbedNoteSubmitter, ownerNoteCapabilities, probes } = fixtures
        const page = mounted()
        const form = (noteId: number, ownerId: number, by: string, label: string) => {
            const capabilities = ClientCapabilities.bind(ClientCapabilities.from(ownerNoteCapabilities), {
                implementationParams: { ownerId },
                authorizerData: { update: { allowed: true, by }, readFrom: { allowed: true } },
            })
            const submitter = Submitter.setCapability(ProbedNoteSubmitter, ClientCapabilities.under(capabilities, 'update'))
            return <Form.Form submitter={Submitter.bind(submitter, { params: { noteId } })} props={{ label }} />
        }

        await page.render(form(1, 1, 'a', 'Først'))
        await typed('text', 'skrevet')
        await page.render(form(1, 1, 'b', 'Så'))
        expect([page.text().startsWith('Så'), probes.mounted, probes.unmounted, mockStores.length])
            .toEqual([true, 1, 0, 1])
        expect(mockStores[0].value('text')).toBe('skrevet')

        await page.render(form(1, 2, 'b', 'Så'))
        expect([probes.mounted, probes.unmounted, mockStores.length]).toEqual([2, 1, 2])

        await page.render(form(2, 2, 'b', 'Så'))
        expect([probes.mounted, probes.unmounted, mockStores.length]).toEqual([3, 2, 3])
    })

    test('the authorizer\'s data bound below the page is found where the walk looks for it', async () => {
        const { ProbedNoteSubmitter, ownerNoteCapabilities } = fixtures
        const page = mounted()
        const form = (allowed: boolean) => {
            const capability = ClientCapabilities.bind(
                ClientCapabilities.under(
                    ClientCapabilities.bind(ClientCapabilities.from(ownerNoteCapabilities), {
                        implementationParams: { ownerId: 1 },
                    }),
                    'update',
                ),
                { authorizerData: { allowed } },
            )
            return <Form.Allowed submitter={Submitter.setCapability(ProbedNoteSubmitter, capability)} fallback="nei">
                ja
            </Form.Allowed>
        }

        await page.render(form(true))
        expect(page.text()).toBe('ja')
        await page.render(form(false))
        expect(page.text()).toBe('nei')
    })
})

describe('a read that is no form', () => {
    test('is given its owner\'s bound capability, with the authorizer\'s data and implementation params bound', async () => {
        const { NotesRead, ownerNoteCapabilities } = fixtures
        const page = mounted()
        const read = (allowed: boolean) => {
            const capabilities = ClientCapabilities.bind(ClientCapabilities.from(ownerNoteCapabilities), {
                implementationParams: { ownerId: 1 },
                authorizerData: { update: { allowed: true }, readFrom: { allowed } },
            })
            return <NotesRead capability={ClientCapabilities.under(capabilities, 'readFrom')} />
        }

        await page.render(read(false))
        expect(page.text()).toBe('nei')
        await page.render(read(true))
        await act(() => new Promise(resolve => setTimeout(resolve, 50)))
        expect(page.text()).toBe('b,c')
    })

    test('keeps its run across renders of what binds it, since a paging list starts over when run changes', async () => {
        const { NotesRead, ownerNoteCapabilities, probes } = fixtures
        const page = mounted()
        const read = () => {
            const capabilities = ClientCapabilities.bind(ClientCapabilities.from(ownerNoteCapabilities), {
                implementationParams: { ownerId: 1 },
                authorizerData: { update: { allowed: true }, readFrom: { allowed: true } },
            })
            return <NotesRead capability={ClientCapabilities.under(capabilities, 'readFrom')} />
        }

        await page.render(read())
        await page.render(read())
        expect(probes.runs.size).toBe(1)
    })
})

describe('a paging of a plain entry, bound where it is mounted', () => {
    test('keeps its list and what reads it as it is bound and mounted again with equal data', async () => {
        const { PagedRows, probes } = fixtures
        const page = mounted()

        await page.render(<PagedRows allowed />)
        await act(() => new Promise(resolve => setTimeout(resolve, 50)))
        expect([page.text(), probes.pagesRead, probes.runs.size]).toEqual(['rad 0', 1, 1])

        await page.render(<PagedRows allowed />)
        await act(() => new Promise(resolve => setTimeout(resolve, 50)))
        expect([page.text(), probes.pagesRead, probes.runs.size]).toEqual(['rad 0', 1, 1])
    })

    test('asks for no page its authorizer refuses, and asks once the data lets it', async () => {
        const { PagedRows, probes } = fixtures
        const page = mounted()

        await page.render(<PagedRows allowed={false} />)
        await act(() => new Promise(resolve => setTimeout(resolve, 50)))
        // The button stays, since the session may be another at the next press.
        expect([page.text(), probes.pagesRead])
            .toEqual([`${actionErrorText(createActionError('UNAUTHENTICATED'))}Last inn flere`, 0])

        await page.render(<PagedRows allowed />)
        await act(() => new Promise(resolve => setTimeout(resolve, 50)))
        expect([page.text(), probes.pagesRead]).toEqual(['rad 0', 1])
    })

    test('says what the server said of a page it refused, asks for no more, and starts over without it', async () => {
        const { ScrolledRows, probes } = fixtures
        const page = mounted()
        let refetch: () => Promise<unknown> = () => Promise.resolve()
        const list = () => <ScrolledRows onRefetch={given => {
            refetch = given
        }} />
        probes.refusedPage = 1

        await page.render(list())
        await act(() => new Promise(resolve => setTimeout(resolve, 50)))
        expect([page.text(), probes.pagesRead]).toEqual(['rad 0Listen er stengt', 2])
        await page.render(list())
        await act(() => new Promise(resolve => setTimeout(resolve, 50)))
        expect(probes.pagesRead).toBe(2)

        probes.refusedPage = null
        await act(() => refetch())
        await act(() => new Promise(resolve => setTimeout(resolve, 50)))
        expect(page.text()).toContain('rad 0rad 1rad 2')
        expect(page.text()).not.toContain('Listen er stengt')
    })

    test('reads a page once and adds it once when the end of its list asks twice, as in strict mode', async () => {
        const { ScrolledRows, probes } = fixtures
        const page = mounted()

        // React runs the effects twice only of what is put in place under a page that is there already.
        await page.render(null)
        await page.render(<StrictMode><ScrolledRows onRefetch={() => undefined} /></StrictMode>)
        await act(() => new Promise(resolve => setTimeout(resolve, 50)))
        expect(page.text().match(/rad \d/g)).toEqual(['rad 0', 'rad 1', 'rad 2'])
        expect(probes.pagesRead).toBe(4)
    })

    test('adds no page to a list that has started over since the page was asked for', async () => {
        const { RowsStartedOver } = fixtures
        const page = mounted()

        await page.render(<RowsStartedOver />)
        await act(() => new Promise(resolve => setTimeout(resolve, 50)))
        expect(page.text().match(/rad \d/g)).toEqual(['rad 0', 'rad 1', 'rad 2'])
    })
})

/** What a field of the latest form would write. */
async function typed(name: string, value: string) {
    const store = mockStores[mockStores.length - 1]
    await act(() => Promise.resolve(store.mount(name, '')).then(() => store.setValue(name, value)))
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


import { Session } from '@/auth/session/Session'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act, StrictMode, Suspense, use, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import type * as FormStoreModule from '@/components/Form/Declared/formStore'
import type { FormStore } from '@/components/Form/Declared/formStore'
import type { Company } from '@/prisma-generated-pn-types'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type { FormEvent, ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockStores: FormStore[] = []
const mockForms: { onSubmit: (event: Pick<FormEvent, 'preventDefault'>) => Promise<void> }[] = []

// The session and the router are read from providers a page has, so a form here is given them by mocks, and its
// action is called with the session of a visitor. Each form's store is taken as it is made, and each <form>'s props
// as it is rendered, for the test to press its button, since the document here takes no input. The inputs that need a
// browser, or read users through the server, render nothing. What renders a form is imported after the mocks, since an
// import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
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
jest.mock('../../../src/app/_components/UI/Select', () => ({ SelectString: () => null }))
jest.mock('../../../src/app/_components/UI/Dropdown', () => ({ __esModule: true, default: () => null }))
jest.mock('../../../src/app/_components/UI/FileInput', () => ({ __esModule: true, default: () => null }))
jest.mock('../../../src/app/_components/User/UserList/UserPicker', () => ({ __esModule: true, default: () => null }))
jest.mock('../../../src/app/_components/NotificationMethodSelector/NotificationMethodSelector', () => ({
    __esModule: true,
    default: () => null,
}))
const loading = Promise.all([
    import('./pressedAtCommitFixtures'),
    import('@/components/Form/Declared/Form'),
    import('@/contexts/CompanySelection'),
    import('@/components/Submitter/Submitter'),
])
let fixtures: Awaited<typeof loading>[0]
let Form: Awaited<typeof loading>[1]['Form']
let CompanySelectionProvider: Awaited<typeof loading>[2]['default']
let Submitter: Awaited<typeof loading>[3]['Submitter']

/** The submits pressed in a commit, which the test awaits once the render is done. */
const presses: Promise<void>[] = []

/** Picked beside a job ad's form. */
const company: Company = {
    id: 9,
    name: 'Bedrift',
    description: '',
    logoImageId: null,
    website: null,
    sponsorTier: 'NONE',
    createdAt: new Date(0),
    updatedAt: new Date(0),
}

beforeAll(async () => {
    const [loadedFixtures, loadedForm, loadedCompanySelection, loadedSubmitter] = await loading
    fixtures = loadedFixtures
    Form = loadedForm.Form
    CompanySelectionProvider = loadedCompanySelection.default
    Submitter = loadedSubmitter.Submitter
})

beforeEach(() => {
    mockStores.length = 0
    mockForms.length = 0
    presses.length = 0
    fixtures.received.length = 0
    // The check mark of a submit waits on a timer, which would outlast the test.
    jest.useFakeTimers()
})

afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
})

describe('a form pressed in the commit that shows it, before its passive effects have run', () => {
    test('sends what a hidden field holds from the defaults, as "Marker betalt" of a registration', async () => {
        const page = mounted()
        await page.render(<PressedAtCommit>{paidForm(7, true)}</PressedAtCommit>)

        expect(await sentAndRefused()).toEqual([[{ registrationId: 7, manuallyPaid: true }], []])
    })

    test('sends it from a row of a list mounted anew, as the rows of a list read again after a refresh', async () => {
        const page = mounted()
        const rows = (read: number) => <div key={read}>
            {paidForm(1, true)}
            {read === 0 ? paidForm(2, true) : <PressedAtCommit>{paidForm(2, true)}</PressedAtCommit>}
        </div>
        await page.render(rows(0))
        await page.render(rows(1))

        expect(await sentAndRefused()).toEqual([[{ registrationId: 2, manuallyPaid: true }], []])
    })

    test('sends a list that has no rows yet', async () => {
        const page = mounted()
        await page.render(<PressedAtCommit>
            <Form.Form submitter={fixtures.QuotasSubmitter} defaultValues={{ quotas: [] }} submitButton={false} />
        </PressedAtCommit>)

        expect(await sentAndRefused()).toEqual([[{ quotas: [] }], []])
    })

    test('names the row of an issue shown at the field above its list', async () => {
        const page = mounted()
        await page.render(<PressedAtCommit>
            <Form.Form
                submitter={fixtures.NamedQuotasSubmitter}
                defaultValues={{ quotas: [{ name: 'VIP', places: 10 }, { name: 'Gjest', places: 0 }] }}
                submitButton={false}
            />
        </PressedAtCommit>)

        await sentAndRefused()
        expect(mockStores[0].errors('quotas').map(issue => issue.message))
            .toEqual(['Gjest: Number must be greater than 0'])
    })

    test('sends the first option a select with no value shows, and a dropdown the same', async () => {
        const page = mounted()
        await page.render(<PressedAtCommit>
            <Form.Form submitter={fixtures.SelectSubmitter} submitButton={false} />
        </PressedAtCommit>)
        await page.render(null)
        await page.render(<PressedAtCommit>
            <Form.Form submitter={fixtures.DropdownSubmitter} submitButton={false} />
        </PressedAtCommit>)

        expect(await sentAndRefused()).toEqual([[{ quotaId: 3 }, { quotaId: 3 }], []])
    })

    test('sends the users picked from lowest to highest, as the field shows them', async () => {
        const page = mounted()
        await page.render(<PressedAtCommit>
            <Form.Form submitter={fixtures.UsersSubmitter} defaultValues={{ userIds: [5, 2] }} submitButton={false} />
        </PressedAtCommit>)

        expect(await sentAndRefused()).toEqual([[{ userIds: [2, 5] }], []])
    })

    test('sends no password the input does not show, nor a file it did not pick', async () => {
        const page = mounted()
        await page.render(<PressedAtCommit>
            <Form.Form submitter={fixtures.PasswordSubmitter} defaultValues={{ password: 'gammelt' }} submitButton={false} />
        </PressedAtCommit>)
        await page.render(null)
        await page.render(<PressedAtCommit>
            <Form.Form
                submitter={fixtures.FileSubmitter}
                defaultValues={{ file: new File(['innhold'], 'gammel.txt') }}
                submitButton={false}
            />
        </PressedAtCommit>)

        const [sent, refused] = await sentAndRefused()
        expect([sent, refused]).toEqual([[{ password: '' }, {}], []])
        expect(sent[1]).not.toHaveProperty('file', expect.any(File))
    })

    test('runs its step before the save', async () => {
        const beforeSave = jest.fn(() => undefined)
        const page = mounted()
        await page.render(<PressedAtCommit>
            <Form.Form submitter={fixtures.StepSubmitter} props={{ beforeSave }} submitButton={false} />
        </PressedAtCommit>)

        expect(await sentAndRefused()).toEqual([[{}], []])
        expect(beforeSave).toHaveBeenCalledTimes(1)
    })

    test('sends the first option a one-group select and a one-user select show', async () => {
        const page = mounted()
        await page.render(<PressedAtCommit>
            <Form.Form submitter={fixtures.OneGroupSubmitter} submitButton={false} />
        </PressedAtCommit>)
        await page.render(null)
        await page.render(<PressedAtCommit>
            <Form.Form submitter={fixtures.OneUserSubmitter} submitButton={false} />
        </PressedAtCommit>)

        expect(await sentAndRefused()).toEqual([[{ addGroupIds: [3] }, { userIds: [3] }], []])
    })

    test('sends no notification method its parent does not offer, and the company picked beside the form', async () => {
        const page = mounted()
        await page.render(<PressedAtCommit>
            <Form.Form
                submitter={fixtures.MethodsSubmitter}
                defaultValues={{ availableMethods: { email: true, emailWeekly: true, push: true } }}
                submitButton={false}
            />
        </PressedAtCommit>)
        await page.render(null)
        await page.render(<CompanySelectionProvider company={company}>
            <PressedAtCommit>
                <Form.Form submitter={fixtures.SelectedCompanySubmitter} submitButton={false} />
            </PressedAtCommit>
        </CompanySelectionProvider>)

        expect(await sentAndRefused()).toEqual([
            [{ availableMethods: { email: true, emailWeekly: false, push: false } }, { companyId: 9 }],
            [],
        ])
    })
})

describe('a form rendered again and pressed in that commit', () => {
    test('sends the defaults it was given anew', async () => {
        const page = mounted()
        await page.render(<PressedAtCommit pressed={false}>{paidForm(7, true)}</PressedAtCommit>)
        await page.render(<PressedAtCommit>{paidForm(7, false)}</PressedAtCommit>)

        expect(await sentAndRefused()).toEqual([[{ registrationId: 7, manuallyPaid: false }], []])
    })

    test('runs the step as it was given in that render', async () => {
        const before = jest.fn(() => undefined)
        const now = jest.fn(() => undefined)
        const page = mounted()
        const form = (beforeSave: () => undefined) => (
            <Form.Form submitter={fixtures.StepSubmitter} props={{ beforeSave }} submitButton={false} />
        )
        await page.render(<PressedAtCommit pressed={false}>{form(before)}</PressedAtCommit>)
        await page.render(<PressedAtCommit>{form(now)}</PressedAtCommit>)

        await sentAndRefused()
        expect([before.mock.calls.length, now.mock.calls.length]).toEqual([0, 1])
    })
})

describe('a form that saves itself, taken away or hidden with a change it has not saved', () => {
    beforeEach(() => {
        jest.useRealTimers()
    })

    test('saves the change as it is taken away', async () => {
        const page = mounted()
        await page.render(renameForm(1))
        await typed('name', 'b')
        await page.render(null)
        await wait(100)

        expect(fixtures.received).toEqual([{ id: 1, name: 'b', note: 'n' }])
    })

    test('saves it to the target it was for when it is made anew for another', async () => {
        const page = mounted()
        await page.render(renameForm(1))
        await typed('name', 'b')
        await page.render(renameForm(2))
        await wait(1300)

        expect(fixtures.received).toEqual([{ id: 1, name: 'b', note: 'n' }])
    })

    test('in strict mode saves nothing unchanged as it is mounted or taken away, and a change once', async () => {
        const page = mounted()
        await page.render(<StrictMode>{renameForm(1)}</StrictMode>)
        await page.render(<StrictMode>{null}</StrictMode>)
        mockStores.length = 0
        await page.render(<StrictMode>{renameForm(1)}</StrictMode>)
        await typed('name', 'b')
        await page.render(<StrictMode>{null}</StrictMode>)
        await wait(1300)

        expect(fixtures.received).toEqual([{ id: 1, name: 'b', note: 'n' }])
    })

    test('saves the change when a Suspense around it hides it again', async () => {
        const root = mounted()
        let suspends = false
        const never = new Promise<void>(() => undefined)
        function MaySuspend() {
            if (suspends) use(never)
            return null
        }
        const shown = () => <Suspense fallback={null}><MaySuspend />{renameForm(1)}</Suspense>
        await root.render(shown())
        await typed('name', 'b')
        suspends = true
        await root.render(shown())
        await wait(1300)

        expect(fixtures.received).toEqual([{ id: 1, name: 'b', note: 'n' }])
        expect(mockStores[0].saveStatus()).toBe('saved')
    })
})

describe('a select of a kind beside the form, shown by a change', () => {
    test('shows its first option as no change, so hiding it again leaves nothing unsaved', async () => {
        const page = mounted()
        await page.render(<Form.Form submitter={fixtures.ShownGroupSubmitter} defaultValues={{ grouped: false }} />)
        await typed('grouped', true)
        await typed('grouped', false)

        expect(mockStores[0].unsaved()).toBe(false)
    })
})

function renameForm(id: number) {
    return <Form.Form
        submitter={Submitter.bind(fixtures.RenameSubmitter, { params: { id } })}
        defaultValues={{ name: 'a', note: 'n' }}
        autosave
    />
}

/** A change of the first form that leaves no field, as typing does until the focus moves. */
function typed(name: string, value: unknown) {
    return act(() => Promise.resolve(mockStores[0].setValue(name, value)))
}

function wait(ms: number) {
    return act(() => new Promise<void>(resolve => {
        setTimeout(resolve, ms)
    }))
}

function paidForm(registrationId: number, manuallyPaid: boolean) {
    return <Form.Form
        submitter={Submitter.bind(fixtures.SetPaidSubmitter, { params: { registrationId } })}
        defaultValues={{ manuallyPaid }}
        submitButton={false}
    />
}

/**
 * Presses the button of the first form rendered in it, in the commit that rendered it: a parent's layout effect runs
 * after its children's and before any passive effect, as a click the browser hands the page right after the commit.
 */
function PressedAtCommit({ pressed = true, children }: { pressed?: boolean, children: ReactNode }) {
    const first = mockForms.length
    useLayoutEffect(() => {
        if (pressed) presses.push(mockForms[first].onSubmit({ preventDefault: () => undefined }))
    })
    return children
}

/** What the actions were given by the presses, and the messages of the errors of no field each form shows. */
async function sentAndRefused() {
    await act(() => Promise.all(presses))
    const refused = mockStores.flatMap(store => store.generalErrors().map(issue => issue.message))
    return [[...fixtures.received], refused]
}

/** A root that runs effects, in a node of a document that holds only what a form with no input needs. */
function mounted() {
    const document = elementsOnlyDocument()
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, window: document.defaultView })
    if (!isElement(document.body)) throw new Error('The body is no element.')
    const root = createRoot(document.body)
    return {
        render: async (children: ReactNode) => {
            // An act given a function that returns no promise is not awaited, and its effects run after it.
            await act(() => Promise.resolve(root.render(children)))
        },
    }
}

type FakeNode = { nodeType: number, nodeValue?: string, children?: FakeNode[] }

function isElement(node: unknown): node is Element {
    return typeof node === 'object' && node !== null && 'nodeType' in node && node.nodeType === 1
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

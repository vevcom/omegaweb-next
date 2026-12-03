import { Session } from '@/auth/session/Session'
import { EditModeContext } from '@/contexts/EditMode'
import { PopUpContext } from '@/contexts/PopUp'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }

// The session, the router and what a pop-up reads of the page are read from providers a page has, so a form here
// is given them by mocks. What renders a form is imported after them, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn(), replace: jest.fn() }),
}))
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
const loadingFixtures = import('./subSubmitterFixtures')
const loadingDeclaredForm = import('../../../src/app/_components/Form/Declared/Form')
let fixtures: Awaited<typeof loadingFixtures>
let declaredForm: Awaited<typeof loadingDeclaredForm>

beforeAll(async () => {
    fixtures = await loadingFixtures
    declaredForm = await loadingDeclaredForm
})

describe('a submitter mounted with editMode', () => {
    test('shows its form only while its rule passes and edit mode is on, and its fallback otherwise', () => {
        const rendered = (allowed: boolean, editing: boolean) => renderToStaticMarkup(
            <InEditMode editing={editing}>
                <OwnNote allowed={allowed} editMode fallback={<i>Notatet</i>} />
            </InEditMode>
        )

        expect(rendered(true, true)).toContain('<form')
        expect(rendered(true, false)).toBe('<i>Notatet</i>')
        expect(rendered(false, true)).toBe('<i>Notatet</i>')
    })

    test('a sub-submitter the same, decided by the owner\'s submitter around it', () => {
        const { NoteSubSubmitter, NoteField, OwnerNoteSubmitter } = fixtures
        const rendered = (allowed: boolean, editing: boolean) => renderToStaticMarkup(
            <InEditMode editing={editing}>
                <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed }}>
                    <NoteSubSubmitter params={{ noteId: 1 }} editMode fallback={<i>Notatet</i>}>
                        <NoteField kind="string" name="text" label="Tekst" />
                    </NoteSubSubmitter>
                </OwnerNoteSubmitter>
            </InEditMode>
        )

        expect(rendered(true, true)).toContain('<form')
        expect(rendered(true, false)).toBe('<i>Notatet</i>')
        expect(rendered(false, true)).toBe('<i>Notatet</i>')
    })

    test('with "overlay" draws the pencil over its box in edit mode, and keeps the form for the pop-up', () => {
        const rendered = (editing: boolean) => renderToStaticMarkup(
            <WithPopUps><InEditMode editing={editing}>
                <OwnNote allowed editMode="overlay" />
            </InEditMode></WithPopUps>
        )

        expect(rendered(true)).toContain('<button')
        expect(rendered(true)).toContain('fa-pencil')
        expect(rendered(true)).not.toContain('<form')
        expect(rendered(false)).toBe('')
    })

    test('registers while its rule passes, from the mount to the unmount, and not while it refuses', async () => {
        const { OwnerNoteSubmitter, NoteSubSubmitter, NoteEditable } = fixtures
        const forms: Record<string, (allowed: boolean) => ReactNode> = {
            submitter: allowed => <OwnNote allowed={allowed} editMode />,
            'sub-submitter': allowed => (
                <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed }}>
                    <NoteSubSubmitter params={{ noteId: 1 }} editMode="overlay" />
                </OwnerNoteSubmitter>
            ),
            editable: allowed => (
                <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed }}>
                    <NoteEditable>Innhold</NoteEditable>
                </OwnerNoteSubmitter>
            ),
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
})

describe('a submitter\'s Allowed', () => {
    test('shows its content while the rule passes, whether edit mode is on or not, and its fallback otherwise', () => {
        const { OwnNoteAllowed, OwnerNoteSubmitter, NoteAllowed } = fixtures
        const forms: Record<string, (allowed: boolean) => ReactNode> = {
            submitter: allowed => (
                <OwnNoteAllowed authorizerData={{ allowed }} fallback={<i>Nei</i>}>Knappen</OwnNoteAllowed>
            ),
            'sub-submitter': allowed => (
                <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed }}>
                    <NoteAllowed fallback={<i>Nei</i>}>Knappen</NoteAllowed>
                </OwnerNoteSubmitter>
            ),
            'owner\'s submitter, with no submitter around it': allowed => (
                <OwnerNoteSubmitter.Allowed
                    implementationParams={{ ownerId: 1 }}
                    authorizerData={{ allowed }}
                    fallback={<i>Nei</i>}
                >Knappen</OwnerNoteSubmitter.Allowed>
            ),
        }

        for (const [what, form] of Object.entries(forms)) {
            const rendered = (allowed: boolean, editing: boolean) => [what, renderToStaticMarkup(
                <InEditMode editing={editing}>{form(allowed)}</InEditMode>
            )]
            expect(rendered(true, false)).toEqual([what, 'Knappen'])
            expect(rendered(true, true)).toEqual([what, 'Knappen'])
            expect(rendered(false, true)).toEqual([what, '<i>Nei</i>'])
        }
    })

    test('never registers with the edit mode context', async () => {
        const { OwnNoteAllowed, OwnerNoteSubmitter, NoteAllowed } = fixtures
        const registered = new Set<string>()
        const page = mounted(registered)

        await page.render(<>
            <OwnNoteAllowed authorizerData={{ allowed: true }}>Knappen</OwnNoteAllowed>
            <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed: true }}>
                <NoteAllowed>Knappen</NoteAllowed>
            </OwnerNoteSubmitter>
        </>)
        expect(registered.size).toBe(0)
    })
})

describe('Form.anyAllowed', () => {
    test('shows its content to those any of its gates lets in, and its fallback to those none does', () => {
        const { Form } = declaredForm
        const Either = Form.anyAllowed(gateFor('regular'), gateFor('admin'))
        const rendered = (who: string) => renderToStaticMarkup(
            <Either who={who} fallback={<i>Nei</i>}>Knappen</Either>
        )

        expect(rendered('regular')).toBe('Knappen')
        expect(rendered('admin')).toBe('Knappen')
        expect(rendered('visitor')).toBe('<i>Nei</i>')
    })

    function gateFor(letIn: string) {
        return function Gate({ who, fallback, children }: { who: string, fallback?: ReactNode, children: ReactNode }) {
            return who === letIn ? children : fallback
        }
    }
})

describe('a submitter\'s fallback', () => {
    test('renders where its rule refuses, and nothing without it', () => {
        const rendered = (allowed: boolean, fallback?: ReactNode) => renderToStaticMarkup(
            <OwnNote allowed={allowed} fallback={fallback} />
        )
        const fallback = <p>Ikke ditt</p>

        expect(rendered(false, fallback)).toBe('<p>Ikke ditt</p>')
        expect(rendered(true, fallback)).toContain('<form')
        expect(rendered(false)).toBe('')
    })
})

function OwnNote({ allowed, ...presented }: {
    allowed: boolean,
    editMode?: true | 'overlay',
    fallback?: ReactNode,
}) {
    const { OwnNoteSubmitter, OwnNoteField } = fixtures
    return (
        <OwnNoteSubmitter
            params={{ noteId: 1 }}
            implementationParams={{ ownerId: 1 }}
            authorizerData={{ allowed }}
            defaultValues={{ text: 'Hei' }}
            {...presented}
        >
            <OwnNoteField kind="string" name="text" label="Tekst" />
        </OwnNoteSubmitter>
    )
}

function InEditMode({ editing, children, registered = new Set() }: {
    editing: boolean,
    children: ReactNode,
    registered?: Set<string>,
}) {
    return <EditModeContext.Provider value={{
        editMode: editing,
        setEditMode: () => undefined,
        somethingToEdit: registered.size > 0,
        addEditableContent: key => registered.add(key),
        removeEditableContent: key => registered.delete(key),
    }}>{children}</EditModeContext.Provider>
}

function WithPopUps({ children }: { children: ReactNode }) {
    return <PopUpContext.Provider value={{
        show: () => undefined,
        remove: () => undefined,
        keyOfCurrentNode: undefined,
        container: null,
    }}>{children}</PopUpContext.Provider>
}

/**
 * A root that runs effects, rendered with edit mode off into a node of a document that holds only
 * what a tree of nothing but text needs, since the tests have no browser.
 */
function mounted(registered: Set<string>) {
    const document = textOnlyDocument()
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, window: document.defaultView })
    const root = createRoot(document.body as unknown as Element)
    return {
        render: async (children: ReactNode) => {
            // An act given a function that returns no promise is not awaited, and its effects run after it.
            await act(() => Promise.resolve(root.render(
                <WithPopUps><InEditMode editing={false} registered={registered}>{children}</InEditMode></WithPopUps>
            )))
        },
    }
}

function textOnlyDocument() {
    const view = { HTMLIFrameElement: class {} }
    const document = {
        nodeType: 9,
        defaultView: view,
        activeElement: null,
        addEventListener: () => undefined,
        createTextNode: (text: string) => textNode(text),
        body: elementNode('BODY'),
    }
    Object.assign(view, { document })
    return document

    function elementNode(nodeName: string) {
        const children: unknown[] = []
        return {
            nodeType: 1,
            nodeName,
            tagName: nodeName,
            get ownerDocument(): unknown {
                return document
            },
            namespaceURI: 'http://www.w3.org/1999/xhtml',
            onclick: null,
            addEventListener: () => undefined,
            appendChild: (child: unknown) => children.push(child),
            insertBefore: (child: unknown) => children.push(child),
            removeChild: (child: unknown) => children.splice(children.indexOf(child), 1),
            set textContent(_: string) {
                children.length = 0
            },
        }
    }

    function textNode(nodeValue: string) {
        return { nodeType: 3, nodeValue }
    }
}

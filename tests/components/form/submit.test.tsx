import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import PopUpProvider from '@/contexts/PopUp'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }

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
const loading = Promise.all([import('./submitFixtures'), import('@/components/Form/Form')])
let fixtures: Awaited<typeof loading>[0]
let Form: Awaited<typeof loading>[1]['Form']

beforeAll(async () => {
    const [loadedFixtures, loadedForm] = await loading
    fixtures = loadedFixtures
    Form = loadedForm.Form
})

beforeEach(() => {
    fixtures.server.calls.length = 0
    fixtures.server.answers = Promise.resolve()
    jest.useFakeTimers()
})

afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
})

describe('a form with several submit buttons', () => {
    test('sends what the pressed one sends beside its fields, and nothing another sent before', async () => {
        const page = await mounted(publishForm('Fest'))
        await page.press('Varsle')
        await page.wait(SUCCESS_FEEDBACK_TIME)
        await page.press('Stille')

        expect(fixtures.server.calls).toEqual([{ title: 'Fest', notify: true }, { title: 'Fest', notify: false }])
    })

    test('shows the wait and the check mark at the pressed one, and holds the others meanwhile', async () => {
        let answer = () => undefined
        fixtures.server.answers = new Promise(resolve => {
            answer = () => void resolve()
        })
        const page = await mounted(publishForm('Fest'))
        expect(page.shown()).toEqual(['Stille', 'Varsle', 'For mange'])

        await page.press('Varsle')
        expect(page.shown()).toEqual(['Stille, held', 'waits', 'For mange, held'])
        answer()
        await page.wait(0)
        expect(page.shown()).toEqual(['Stille, held', 'done', 'For mange, held'])
        await page.wait(SUCCESS_FEEDBACK_TIME)
        expect(page.shown()).toEqual(['Stille', 'Varsle', 'For mange'])
    })

    test('keeps the check mark at it when the page the save refreshed gives other defaults', async () => {
        const page = await mounted(publishForm('Fest'))
        await page.press('Varsle')
        await page.render(publishForm('Ny fest'))

        expect(page.shown()).toEqual(['Stille, held', 'done', 'For mange, held'])
    })

    test('shows at it that the schema refused what it sends, which is in no field, and then sends another', async () => {
        const page = await mounted(publishForm('Fest'))
        await page.press('For mange')
        expect([page.errors(), page.shown(), fixtures.server.calls])
            .toEqual([['Høyst fem'], ['Stille', 'Varsle', 'For mange'], []])

        await page.press('Stille')
        expect([page.errors(), fixtures.server.calls]).toEqual([[], [{ title: 'Fest', notify: false }]])
    })

    test('sends once when a second is pressed before the first has answered', async () => {
        const page = await mounted(publishForm('Fest'))
        await page.pressAtOnce('Varsle', 'Stille')

        expect(fixtures.server.calls).toEqual([{ title: 'Fest', notify: true }])
        expect(page.shown()).toEqual(['Stille, held', 'done', 'For mange, held'])
    })

    test('sends by the answer to a confirmation and not by the button that asks it', async () => {
        const page = await mounted(<PopUpProvider>
            <Form.Form submitter={fixtures.ConfirmedSubmitter} defaultValues={{ title: 'Fest' }} submitButton={false} />
        </PopUpProvider>)
        await page.press('Varsle')
        expect(fixtures.server.calls).toEqual([])

        await page.press('Ja')
        expect(fixtures.server.calls).toEqual([{ title: 'Fest', notify: true }])
    })

    test('sends nothing of a pressed one when the form\'s own button is pressed after it', async () => {
        const page = await mounted(<Form.Form
            submitter={fixtures.OwnButtonBesideSubmitter}
            defaultValues={{ title: 'Fest' }}
            submitButton={false}
        />)
        await page.press('To kopier')
        await page.wait(SUCCESS_FEEDBACK_TIME)
        await page.press('En kopi')

        expect(fixtures.server.calls).toEqual([{ title: 'Fest', copies: 2 }, { title: 'Fest' }])
        expect(page.shown()).toEqual(['To kopier, held', 'done'])
    })

    test('is refused inside a form that saves itself', () => {
        expect(() => renderToStaticMarkup(<Form.Form submitter={fixtures.PublishSubmitter} autosave />))
            .toThrow('Submit is inside a form that saves itself')
    })
})

function publishForm(title: string) {
    return <Form.Form submitter={fixtures.PublishSubmitter} defaultValues={{ title }} submitButton={false} />
}

/** The form rendered in a document that takes no input, whose buttons are pressed by the handlers React gave them. */
async function mounted(form: ReactNode) {
    const document = elementsOnlyDocument()
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, window: document.defaultView, document })
    if (!isElement(document.body)) throw new Error('The body is no element.')
    const root = createRoot(document.body)
    // An act given a function that returns no promise is not awaited, and its effects run after it.
    const render = (children: ReactNode) => act(() => Promise.resolve(root.render(children)))
    await render(form)

    const all = (tag: string) => below(document.body).filter(node => node.nodeName === tag)
    // As a browser does: the click of a button that can be pressed, and then the submit of its form.
    const click = (label: string) => {
        const button = all('BUTTON').find(node => textOf(node) === label)
        if (!button) throw new Error(`No button "${label}".`)
        const { onClick, disabled, type } = propsOf(button)
        if (disabled) return
        let prevented = false
        onClick?.({
            currentTarget: button,
            preventDefault: () => {
                prevented = true
            },
        })
        if (type === 'submit' && !prevented) submitFormIn(document.body)
    }
    const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms))
    const pressAtOnce = (...labels: string[]) => act(async () => {
        labels.forEach(click)
        await jest.advanceTimersByTimeAsync(0)
    })
    return {
        render,
        wait,
        pressAtOnce,
        press: (label: string) => pressAtOnce(label),
        shown: () => all('BUTTON').map(button => {
            if (below(button).some(node => node.nodeName === 'svg')) return 'done'
            return `${textOf(button) || 'waits'}${propsOf(button).disabled ? ', held' : ''}`
        }),
        errors: () => all('P').map(textOf).filter(error => error !== ''),
    }
}

type FakeNode = { nodeType: number, nodeName?: string, nodeValue?: string, children?: FakeNode[] }

type Handled = {
    onClick?: (event: { currentTarget: object, preventDefault: () => void }) => void,
    onSubmit?: (event: { preventDefault: () => void }) => void,
    disabled?: boolean,
    type?: string,
}

function below(node: FakeNode): FakeNode[] {
    return (node.children ?? []).flatMap(child => [child, ...below(child)])
}

function textOf(node: FakeNode) {
    return below(node).map(child => child.nodeValue ?? '').join('')
}

/** The props React last gave an element, which it keeps on the node. */
function propsOf(node: FakeNode): Handled {
    const props: unknown = Object.entries(node).find(([key]) => key.startsWith('__reactProps'))?.[1]
    if (!isHandled(props)) throw new Error('React gave the node no props.')
    return props
}

/** Submits the one form of the page. */
function submitFormIn(body: FakeNode) {
    const form = below(body).find(node => node.nodeName === 'FORM')
    if (form) propsOf(form).onSubmit?.({ preventDefault: () => undefined })
}

function isHandled(props: unknown): props is Handled {
    return typeof props === 'object' && props !== null
}

function isElement(node: unknown): node is Element {
    return typeof node === 'object' && node !== null && 'nodeType' in node && node.nodeType === 1
}

function elementsOnlyDocument() {
    const view = { HTMLIFrameElement: class {} }
    const document = {
        nodeType: 9,
        defaultView: view,
        activeElement: null,
        getElementsByTagName: () => [],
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
            focus: () => undefined,
            get form(): object {
                return { reportValidity: () => true, requestSubmit: () => submitFormIn(document.body) }
            },
            showModal: () => undefined,
            close: () => undefined,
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

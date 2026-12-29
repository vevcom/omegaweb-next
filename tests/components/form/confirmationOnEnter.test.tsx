import { propsOf, textOf } from 'tests/fakeDocument'
import { createFormStore } from '@/components/Form/formStore'
import { UnstyledSubmitButton } from '@/components/Form/SubmitParts'
import { SubmitterContext, submitterStateOf } from '@/components/Form/submitterContext'
import SubmitButton from '@/components/UI/SubmitButton'
import { InsidePopUpContext, PopUpContext } from '@/contexts/PopUp'
import { describe, expect, jest, test } from '@jest/globals'
import { act, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactNode } from 'react'
import type { FormStore } from '@/components/Form/formStore'
import type { ErrorMessage } from '@/services/error'
import type { PopUpKeyType } from '@/contexts/PopUp'

// The router is read by a pop-up that keeps itself in the url, which none here does.
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))

const confirmation = { confirm: true, text: 'Sikker?' }
const browserAccepts = jest.fn(() => true)
const shared = <SubmitButton color="error" success={false} confirmation={confirmation}>Slett</SubmitButton>
const unstyled = unstyledOf(createFormStore(() => []))

describe.each([
    ['the shared button', 'inside a pop-up', shared, true],
    ['the shared button', 'outside one', shared, false],
    ['the unstyled button', 'inside a pop-up', unstyled, true],
    ['the unstyled button', 'outside one', unstyled, false],
])('a form where %s asks a confirmation, %s', (name, place, button, insidePopUp) => {
    test('is sent by Enter in a field only when the question is answered', async () => {
        const page = await mounted(button, insidePopUp)

        await page.enterInField()
        expect([page.asked(), page.submits()]).toEqual([true, 0])
        await page.enterInField()
        expect([page.asked(), page.submits()]).toEqual([true, 0])

        await page.press('Ja')
        expect(page.submits()).toBe(1)
    })

    test('is not sent where the question is answered with no', async () => {
        const page = await mounted(button, insidePopUp)

        await page.enterInField()
        await page.press('Nei')
        expect([page.asked(), page.submits()]).toEqual([false, 0])
    })

    test('asks nothing while the browser refuses a field, which the question would cover', async () => {
        const page = await mounted(button, insidePopUp)
        browserAccepts.mockReturnValue(false)

        await page.enterInField()
        await page.press('Slett')
        expect([page.asked(), page.submits()]).toEqual([false, 0])
        browserAccepts.mockReturnValue(true)
    })
})

describe('a question outside a pop-up, answered with yes', () => {
    test('is closed when the form refuses its values, which are never sent', async () => {
        const { page } = await mountedWithStore([{ message: 'For kort' }])

        await page.enterInField()
        await page.press('Ja')
        expect(page.asked()).toBe(false)
    })

    test('stands while the submit is under way, and is closed when the server refuses it', async () => {
        const { page, store } = await mountedWithStore([])

        await page.enterInField()
        await page.press('Ja')
        expect([page.asked(), store.submitState()]).toEqual([true, 'pending'])

        await act(() => Promise.resolve(store.refuse([{ message: 'Fant ikke ressursen.' }])))
        expect(page.asked()).toBe(false)
    })

    test('stands with its check mark when the submit succeeds, and is closed a moment after', async () => {
        jest.useFakeTimers()
        const { page, store } = await mountedWithStore([])

        await page.enterInField()
        await page.press('Ja')
        await act(() => Promise.resolve(store.succeed()))
        expect(page.asked()).toBe(true)
        await act(() => Promise.resolve(jest.runAllTimers()))
        expect(page.asked()).toBe(false)
        jest.useRealTimers()
    })
})

/** The unstyled button in a form whose check finds `issues`, and what holds the form's submit. */
async function mountedWithStore(issues: ErrorMessage[]) {
    const store = createFormStore(() => issues)
    const page = await mounted(unstyledOf(store), false, jest.fn(() => void store.startSubmit()))
    return { page, store }
}

/** A form with a button that asks, in a document that knows of a press only what a browser does with a button. */
async function mounted(button: ReactNode, insidePopUp: boolean, onSubmit = jest.fn()) {
    const document = pressableDocument()
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, window: document.defaultView, document })
    const [body, popUps] = [document.body, document.createElement('div')]
    if (!isElement(body) || !isElement(popUps)) throw new Error('What a form is rendered into is no element.')
    await act(() => Promise.resolve(createRoot(body).render(
        <Page insidePopUp={insidePopUp} container={popUps}><form onSubmit={onSubmit}>{button}</form></Page>
    )))
    const buttons = () => [...within(body), ...within(popUps)].filter(node => node.nodeName === 'BUTTON')

    return {
        // The browser presses the first submit button of the form, and without one it submits a form of one field itself.
        enterInField: () => {
            const first = within(body).find(node => node.nodeName === 'BUTTON' && propsOf(node).type === 'submit')
            return act(() => Promise.resolve(first ? first.click() : onSubmit()))
        },
        press: (label: string) => {
            const pressed = buttons().find(node => textOf(node) === label)
            if (!pressed) throw new Error(`No button says ${label}.`)
            return act(() => Promise.resolve(pressed.click()))
        },
        asked: () => [body, popUps].some(node => textOf(node).includes('Sikker?')),
        submits: () => onSubmit.mock.calls.length,
    }
}

function unstyledOf(store: FormStore) {
    return <SubmitterContext.Provider value={submitterStateOf(store, {
        disabled: false,
        submitColor: 'primary',
        rendersForm: true,
    })}>
        <UnstyledSubmitButton confirmation={confirmation}>Slett</UnstyledSubmitButton>
    </SubmitterContext.Provider>
}

function Page({ insidePopUp, container, children }: { insidePopUp: boolean, container: HTMLElement, children: ReactNode }) {
    const [keyOfCurrentNode, show] = useState<PopUpKeyType>()
    const context = useMemo(() => ({ show, remove: () => show(undefined), keyOfCurrentNode, container }), [
        keyOfCurrentNode,
        container,
    ])
    return <PopUpContext.Provider value={context}>
        <InsidePopUpContext.Provider value={insidePopUp}>{children}</InsidePopUpContext.Provider>
    </PopUpContext.Provider>
}

type FakeNode = { nodeType: number, nodeName?: string, nodeValue?: string, children?: FakeNode[], click(): void }

/** Whether a node is an element as React reads one, which is all of an element it reads here. */
function isElement(node: unknown): node is HTMLElement & FakeNode {
    return typeof node === 'object' && node !== null && 'nodeType' in node && node.nodeType === 1
}

function within(node: FakeNode): FakeNode[] {
    return (node.children ?? []).flatMap(child => [child, ...within(child)])
}

function isHandler(prop: unknown): prop is (event: { preventDefault: () => void, currentTarget?: object }) => void {
    return typeof prop === 'function'
}

function pressableDocument() {
    const listening = { addEventListener: () => undefined, removeEventListener: () => undefined }
    const document = {
        ...listening,
        nodeType: 9,
        defaultView: { ...listening, HTMLIFrameElement: class {}, HTMLElement: class {} },
        activeElement: null,
        createTextNode: (text: string) => ({ nodeType: 3, nodeValue: text }),
        createElement: (nodeName: string) => elementNode(nodeName.toUpperCase()),
        createElementNS: (_: string, nodeName: string) => elementNode(nodeName),
        body: elementNode('BODY'),
    }
    Object.assign(document.defaultView, { document })
    return document

    function elementNode(nodeName: string) {
        const children: FakeNode[] = []
        return {
            ...listening,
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
            setAttribute: () => undefined,
            removeAttribute: () => undefined,
            focus: () => undefined,
            form: { reportValidity: browserAccepts },
            showModal: () => undefined,
            close: () => undefined,
            appendChild: (child: FakeNode) => children.push(child),
            insertBefore: (child: FakeNode, before: FakeNode) => children.splice(children.indexOf(before), 0, child),
            removeChild: (child: FakeNode) => children.splice(children.indexOf(child), 1),
            set textContent(text: string) {
                children.length = 0
                if (text !== '') children.push({ nodeType: 3, nodeValue: text, click: () => undefined })
            },
            /** Calls what the button was rendered with, and submits the form when it is a submit button not prevented. */
            click() {
                const { type, onClick } = propsOf(this)
                const preventDefault = jest.fn()
                if (isHandler(onClick)) onClick({ preventDefault, currentTarget: this })
                const form = within(document.body).find(node => node.nodeName === 'FORM')
                const onSubmit = form && propsOf(form).onSubmit
                if (type !== 'submit' || preventDefault.mock.calls.length > 0) return
                if (isHandler(onSubmit)) onSubmit({ preventDefault })
            },
        }
    }
}

import { Session } from '@/auth/session/Session'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'

const deadline = Date.UTC(2026, 7, 20, 12)
const mockSession = {
    loading: false,
    session: Session.fromJsObject({ user: null, permissions: ['APPLICATION_USE'], memberships: [] }),
}
const mockCount = jest.fn<(input: unknown) => Promise<unknown>>()

// The session is read from a provider a page has, and the action needs a request. The countdown is imported after the
// mocks, since an import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/app/_capabilities/applications/periods/actions', () => ({
    readNumberOfApplicationsAction: (input: unknown) => mockCount(input),
}))
const loading = import('@/app/(omegaweb)/applications/[periodName]/countdown/FinalCountdown')

let root: Root
let stored: number
let countedAt: number[]

beforeEach(async () => {
    await loading
    stored = 3
    countedAt = []
    mockCount.mockImplementation(() => {
        countedAt.push(Date.now() - deadline)
        return Promise.resolve({ success: true, data: stored })
    })
    jest.useFakeTimers({ now: deadline - 12_000 })
})

afterEach(async () => {
    await act(() => Promise.resolve(root.unmount()))
    jest.useRealTimers()
})

test('the applications are counted every other second up to the deadline, while the seconds are shown', async () => {
    const page = await opened()
    await page.waitUntil(-1)

    expect(countedAt).toEqual([-10_000, -8_000, -6_000, -4_000, -2_000])
    expect(page.text()).toMatch(/^\d$/)
    expect(mockCount).toHaveBeenLastCalledWith({ params: { name: 'Høst' } })
})

test('an application sent just before the deadline is in the number, also when it takes some seconds to store', async () => {
    const page = await opened()
    await page.waitUntil(-100)
    stored = 4
    await page.waitUntil(3_000)
    expect(page.text()).toBe('4 søknader')

    stored = 5
    await page.waitUntil(6_000)
    expect(page.text()).toBe('5 søknader')
})

test('the counting ends once a count begun a minute after the deadline is in', async () => {
    const page = await opened()
    await page.waitUntil(59_000)
    mockCount.mockImplementationOnce(() => Promise.resolve({ success: false, errorCode: 'UNKNOWN ERROR' }))
    stored = 4
    await page.waitUntil(5 * 60_000)

    expect(countedAt.filter(at => at > 58_000)).toEqual([62_000])
    expect(page.text()).toBe('4 søknader')
})

/** The countdown opened twelve seconds before the deadline, as its page does. */
async function opened() {
    const { default: FinalCountdown } = await loading
    const document = elementsOnlyDocument()
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, window: document.defaultView })
    if (!isElement(document.body)) throw new Error('The body is no element.')
    root = createRoot(document.body)
    const end = new Date(deadline)
    // An act given a function that returns no promise is not awaited, and its effects run after it.
    await act(() => Promise.resolve(root.render(<FinalCountdown periodName="Høst" end={end} />)))
    return {
        text: () => textOf(document.body).replace(/\s+/g, ' '),
        /** Lets the time run to so long after the deadline, with a render for each step of it, as in a browser. */
        waitUntil: async (afterDeadline: number) => {
            while (Date.now() < deadline + afterDeadline) {
                const step = Math.min(50, deadline + afterDeadline - Date.now())
                await act(() => jest.advanceTimersByTimeAsync(step))
            }
        },
    }
}

type FakeNode = { nodeType: number, nodeValue?: string, children?: FakeNode[] }

function textOf(node: FakeNode): string {
    return node.nodeType === 3 ? node.nodeValue ?? '' : (node.children ?? []).map(textOf).join('')
}

function isElement(node: unknown): node is Element {
    return typeof node === 'object' && node !== null && 'nodeType' in node && node.nodeType === 1
}

/** A document that holds only what the countdown needs, since the tests have no browser. */
function elementsOnlyDocument() {
    const view = { HTMLIFrameElement: class {} }
    const document = {
        nodeType: 9,
        defaultView: view,
        activeElement: null,
        addEventListener: () => undefined,
        createTextNode: (text: string) => ({ nodeType: 3, nodeValue: text }),
        createElement: (nodeName: string) => elementNode(nodeName.toUpperCase()),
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
            classList: { add: () => undefined, remove: () => undefined },
            get ownerDocument(): unknown {
                return document
            },
            namespaceURI: 'http://www.w3.org/1999/xhtml',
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

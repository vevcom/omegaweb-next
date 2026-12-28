import { DomainContext } from '@/lib/sites/context'
import { appHref } from '@/lib/sites/href'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'

const SITE = 'https://omega.ntnu.no'
const LOGOUT_PAGE = `${SITE}/logout`
const TRY_AGAIN = 'Prøv å logge ut igjen'

const mockSignOut = jest.fn<(options: unknown) => Promise<unknown>>()

// The logout page is imported after the mocks, since an import at the top is run before them.
jest.mock('next-auth/react', () => ({ signOut: (options: unknown) => mockSignOut(options) }))
jest.mock('../../src/app/_components/PushNotifications/browserPushSubscription', () => ({
    removeBrowserPushSubscription: () => Promise.resolve(),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => ({ resolveHref: (path: string) => path }),
}))
const loading = import('@/pageKits/auth/components/LogOut')
let LogOut: Awaited<typeof loading>['default']
let root: Root

beforeAll(async () => {
    LogOut = (await loading).default
})
beforeEach(() => {
    mockSignOut.mockReset()
})
afterEach(() => act(() => Promise.resolve(root.unmount())))

describe('the logout page', () => {
    test('goes on to the auth domain once the visitor is signed out', async () => {
        mockSignOut.mockResolvedValue({ url: SITE })
        const page = await opened()

        expect(mockSignOut).toHaveBeenCalledWith({ redirect: false })
        const endSession = new URL(page.location.href)
        expect(endSession.origin + endSession.pathname).toBe(`${DomainContext.authOrigin()}/api/oidc/end-session`)
        expect(endSession.searchParams.get('post_logout_redirect_uri')).toBe(`${SITE}/`)
    })

    test('goes straight back to the site in its app, whose web view holds no session of the auth domain', async () => {
        mockSignOut.mockResolvedValue({ url: SITE })
        const page = await opened({ Capacitor: {} })

        expect(mockSignOut).toHaveBeenCalledTimes(1)
        expect(page.location.href).toBe('/')
    })

    test('stays and says so when the sign-out fails, and its button tries again', async () => {
        mockSignOut.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue({ url: SITE })
        const page = await opened()

        expect(page.location.href).toBe(LOGOUT_PAGE)
        expect(page.text()).toBe(`En ukjent feil har oppstått${TRY_AGAIN}`)

        await page.press(TRY_AGAIN)
        expect(mockSignOut).toHaveBeenCalledTimes(2)
        expect(page.location.href).toContain('/api/oidc/end-session')
    })
})

/**
 * The page opened in a document that takes no input, whose button is pressed by the handler React gave it.
 * `onWindow` is what an app puts there.
 */
async function opened(onWindow: Record<string, unknown> = {}) {
    const location = { href: LOGOUT_PAGE, origin: SITE }
    const document = elementsOnlyDocument(location)
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, window: { ...document.defaultView, ...onWindow } })
    if (!isElement(document.body)) throw new Error('The body is no element.')
    root = createRoot(document.body)
    // An act given a function that returns no promise is not awaited, and its effects run after it.
    await act(() => Promise.resolve(root.render(<LogOut callbackUrl={appHref('/')} />)))
    return {
        location,
        text: () => textOf(document.body),
        press: (label: string) => act(() => {
            const button = below(document.body).find(node => node.nodeName === 'BUTTON' && textOf(node) === label)
            if (!button) throw new Error(`No button "${label}".`)
            return Promise.resolve(pressHandlerOf(button)())
        }),
    }
}

type FakeNode = { nodeType: number, nodeName?: string, nodeValue?: string, children?: FakeNode[] }

function below(node: FakeNode): FakeNode[] {
    return (node.children ?? []).flatMap(child => [child, ...below(child)])
}

function textOf(node: FakeNode) {
    return below(node).map(child => child.nodeValue ?? '').join('')
}

/** What React calls when the button is pressed, among the props it keeps on the node. */
function pressHandlerOf(button: FakeNode): () => unknown {
    const props: unknown = Object.entries(button).find(([key]) => key.startsWith('__reactProps'))?.[1]
    if (!hasPressHandler(props)) throw new Error('The button does nothing when pressed.')
    return props.onClick
}

function hasPressHandler(props: unknown): props is { onClick: () => unknown } {
    return typeof props === 'object' && props !== null && 'onClick' in props && typeof props.onClick === 'function'
}

function isElement(node: unknown): node is Element {
    return typeof node === 'object' && node !== null && 'nodeType' in node && node.nodeType === 1
}

function elementsOnlyDocument(location: { href: string, origin: string }) {
    const view = { HTMLIFrameElement: class {}, location }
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

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactNode } from 'react'

type FakeNode = {
    nodeType: number,
    nodeName?: string,
    nodeValue?: string | null,
    children?: FakeNode[],
    /** What an input shows. */
    value?: string,
    parentNode?: FakeNode | null,
}

type Handler = (event?: unknown) => unknown

/** What was focused last, which has the focus for as long as it is in the document. */
const lastFocused: { element: FakeNode | null } = { element: null }

/**
 * Renders in a document of elements alone, with no layout and no events of its own, so a test does what a browser
 * would by the handlers React gave the elements. The window has what is given as `windowParts` besides.
 */
export async function mountedInFakeDocument(content: ReactNode, windowParts: Pick<Partial<Window>, 'sessionStorage'> = {}) {
    const document = fakeDocument()
    Object.assign(document.defaultView, windowParts)
    Object.assign(globalThis, {
        IS_REACT_ACT_ENVIRONMENT: true,
        window: document.defaultView,
        document,
        self: globalThis,
        HTMLElement: FakeElement,
    })
    const { body } = document
    if (!isReactContainer(body)) throw new Error('The body is no element.')
    const root = createRoot(body)
    // An act given a function that returns no promise is not awaited, and its effects run after it.
    const render = (children: ReactNode) => act(() => Promise.resolve(root.render(children)))
    await render(content)

    const all = (tag: string) => below(body).filter(node => node.nodeName === tag)
    const labelled = (tag: string, label: string) => {
        const found = all(tag).find(node => [textOf(node), propsOf(node)['aria-label']].includes(label))
        if (!found) throw new Error(`No ${tag} "${label}".`)
        return found
    }
    /** What the browser does with the form an element stands in, if any, when it submits. */
    const submitAround = (node: FakeNode) => {
        if (isInert(node)) return
        const form = ancestorsOf(node).find(ancestor => ancestor.nodeName === 'FORM')
        if (form) handlerOf(form, 'onSubmit')?.({ preventDefault: () => undefined })
    }
    return {
        all,
        labelled,
        render,
        unmount: () => act(() => Promise.resolve(root.unmount())),
        text: () => textOf(body),
        /** Presses a button, given itself when it has no label. */
        press: (pressed: string | FakeNode) => act(async () => {
            const button = typeof pressed === 'string' ? labelled('BUTTON', pressed) : pressed
            const { disabled, type } = propsOf(button)
            if (disabled || isInert(button)) return
            if (button instanceof FakeElement) button.focus()
            await handlerOf(button, 'onClick')?.({})
            // A button is one that submits when it says nothing else.
            if (type === undefined || type === 'submit') submitAround(button)
        }),
        /**
         * Presses something, or the page itself. The document hears it first, and the focus moves after `mousedown`,
         * which of a tap comes once the finger is lifted and of a swipe never.
         */
        pressOutside: async (by: 'mouse' | 'tap' | 'swipe', pressed: FakeNode = body) => {
            const hears = (name: string) => act(() => Promise.resolve(document.hears(name, { target: pressed })))
            await hears('pointerdown')
            if (by !== 'mouse') {
                await hears('touchstart')
                await act(() => new Promise(resolve => setTimeout(resolve)))
            }
            if (by === 'swipe') return
            await hears('mousedown')
            if (pressed instanceof FakeElement) pressed.focus()
            await hears('mouseup')
        },
        /**
         * Taps what is gone from the document once the tap has begun, so it alone hears the finger lifted, and says
         * whether the browser goes on to click what lies there then.
         */
        tapWhatGoes: async () => {
            const target = { nodeType: 1, ...listens() }
            let clicks = true
            await act(() => Promise.resolve(document.hears('touchstart', { type: 'touchstart', target })))
            target.hears('touchend', { cancelable: true, preventDefault: () => { clicks = false } })
            return { clicks }
        },
        /** Comes back to the tab from another one. */
        returnToTab: () => act(() => Promise.resolve(document.hears('visibilitychange', {}))),
        focused: document.focused,
        /** Presses Tab, which takes the focus to the next element in the document that Tab reaches, or to none. */
        pressTab: ({ shift = false } = {}) => act(async () => {
            const from = document.focused()
            const ahead = shift ? below(body).reverse() : below(body)
            const reached = ahead.slice(ahead.indexOf(from) + 1)
                .find(node => node instanceof FakeElement && node.tabIndex >= 0 && !propsOf(node).disabled)
            lastFocused.element = reached ?? null
            if (reached) await handlerOf(reached, 'onFocus')?.({ relatedTarget: from })
        }),
        typeIn: (input: FakeNode, value: string) => act(async () => {
            if (isInert(input)) return
            const heard = showTyped(input, value)
            if (!heard) return
            await handlerOf(input, 'onChange')?.({ target: { value, valueAsNumber: parseFloat(value) } })
        }),
        tick: (box: FakeNode, checked: boolean) => act(async () => {
            await handlerOf(box, 'onChange')?.({ target: { checked } })
        }),
        pressEnterIn: (input: FakeNode) => act(() => Promise.resolve(submitAround(input))),
        chooseFiles: (input: FakeNode, files: File[]) => act(async () => {
            await handlerOf(input, 'onChange')?.({ target: { files }, preventDefault: () => undefined })
        }),
        /** Lets a key go in an element, as each element around it and then the window hears it until one stops it. */
        releaseKeyIn: (node: FakeNode, key: string) => act(async () => {
            let reachedWindow = true
            const event = { key, stopPropagation: () => { reachedWindow = false } }
            for (const heardBy of [node, ...ancestorsOf(node)]) {
                if (reachedWindow) await handlerOf(heardBy, 'onKeyUp')?.(event)
            }
            if (reachedWindow) document.defaultView.hears('keyup', event)
            return { reachedWindow }
        }),
    }
}

export function below(node: FakeNode): FakeNode[] {
    return (node.children ?? []).flatMap(child => [child, ...below(child)])
}

export function textOf(node: FakeNode) {
    return below(node).map(child => child.nodeValue ?? '').join('')
}

/** The props React last gave an element, which it keeps on the node. */
export function propsOf(node: FakeNode): Record<string, unknown> {
    const props: unknown = Object.entries(node).find(([key]) => key.startsWith('__reactProps'))?.[1]
    return isRecord(props) ? props : {}
}

export function isHandler(value: unknown): value is Handler {
    return typeof value === 'function'
}

/** Waits for what comes by itself, such as an answer of the server, and throws when it has not come in four seconds. */
export async function until(isReached: () => boolean | Promise<boolean>) {
    for (let tries = 0; tries < 200; tries++) {
        if (await isReached()) return
        await act(() => new Promise(resolve => setTimeout(resolve, 20)))
    }
    throw new Error('What was waited for did not come within four seconds.')
}

/**
 * Has the input show what is typed, and says whether React tells its handler: it does not where the
 * input shows what React last saw it show, which a default given later is not part of.
 */
function showTyped(input: FakeNode, value: string) {
    Reflect.set(FakeElement.prototype, 'value', value, input)
    const seen: unknown = Reflect.get(input, '_valueTracker')
    if (!isValueTracker(seen)) return true
    const heard = seen.getValue() !== value
    seen.setValue(value)
    return heard
}

function isValueTracker(value: unknown): value is { getValue: () => string, setValue: (value: string) => void } {
    return isRecord(value) && isHandler(value.getValue) && isHandler(value.setValue)
}

function handlerOf(node: FakeNode, name: string) {
    const handler = propsOf(node)[name]
    return isHandler(handler) ? handler : undefined
}

function ancestorsOf(node: FakeNode): FakeNode[] {
    return node.parentNode ? [node.parentNode, ...ancestorsOf(node.parentNode)] : []
}

/** Whether an element stands in a part of the page that takes no input and holds no focus. */
function isInert(node: FakeNode) {
    return [node, ...ancestorsOf(node)].some(around => Boolean(propsOf(around).inert))
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null
}

function isReactContainer(node: FakeNode): node is FakeNode & Element {
    return node.nodeType === 1
}

class FakeElement {
    nodeType = 1
    namespaceURI = 'http://www.w3.org/1999/xhtml'
    onclick = null
    classList = { add: () => undefined, remove: () => undefined }
    style = { setProperty: () => undefined }
    options: FakeNode[] = []
    selectionStart = 0
    selectionEnd = 0
    defaultValue = ''
    given: string | undefined
    children: FakeNode[] = []
    parentNode: FakeNode | null = null
    ownerDocument: unknown
    nodeName: string
    tagName: string

    constructor(nodeName: string, ownerDocument: unknown) {
        this.nodeName = nodeName
        this.tagName = nodeName
        this.ownerDocument = ownerDocument
    }

    /** An input shows its default until it is given a value or typed in, and no new default after that. */
    get value() {
        return this.given ?? this.defaultValue
    }

    set value(value: string) {
        this.given = value
    }

    set textContent(text: string) {
        this.children = text === '' ? [] : [{ nodeType: 3, nodeValue: text, parentNode: this }]
    }

    appendChild(child: FakeNode) {
        this.insertBefore(child, null)
    }

    insertBefore(child: FakeNode, before: FakeNode | null) {
        if (child.parentNode?.children) child.parentNode.children.splice(child.parentNode.children.indexOf(child), 1)
        this.children.splice(before ? this.children.indexOf(before) : this.children.length, 0, child)
        child.parentNode = this
    }

    removeChild(child: FakeNode) {
        this.children.splice(this.children.indexOf(child), 1)
        child.parentNode = null
    }

    contains(node: FakeNode) {
        return node === this || below(this).includes(node)
    }

    /** Every element inside this one, whatever is asked for. */
    querySelectorAll() {
        return below(this).filter(node => node instanceof FakeElement)
    }

    /** Finds nothing, as there is no layout to look something up for. */
    querySelector() {
        return null
    }

    get tabIndex() {
        const { tabIndex } = propsOf(this)
        if (typeof tabIndex === 'number') return tabIndex
        return ['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(this.nodeName) ? 0 : -1
    }

    addEventListener() {}
    removeEventListener() {}
    setAttribute() {}
    removeAttribute() {}
    blur() {}

    focus() {
        if (!propsOf(this).disabled) lastFocused.element = this
    }

    getBoundingClientRect() {
        return { top: 0, left: 0, right: 0, bottom: 0 }
    }
}

function fakeDocument() {
    const view = { ...listens(), HTMLIFrameElement: class {} }
    const document = {
        ...listens(),
        nodeType: 9,
        visibilityState: 'visible',
        defaultView: view,
        createTextNode: (text: string) => ({ nodeType: 3, nodeValue: text }),
        createElement: (nodeName: string) => new FakeElement(nodeName.toUpperCase(), document),
        createElementNS: (_: string, nodeName: string) => new FakeElement(nodeName, document),
    }
    const body = new FakeElement('BODY', document)
    const focused = (): FakeNode => {
        const { element } = lastFocused
        return element && body.contains(element) && !isInert(element) ? element : body
    }
    Object.assign(view, { document })
    Reflect.defineProperty(document, 'activeElement', { get: focused })
    return Object.assign(document, { documentElement: new FakeElement('HTML', document), body, focused })
}

function listens() {
    const handlers = new Map<string, Set<Handler>>()
    return {
        addEventListener: (name: string, handler: Handler) => {
            handlers.set(name, (handlers.get(name) ?? new Set()).add(handler))
        },
        removeEventListener: (name: string, handler: Handler) => {
            handlers.get(name)?.delete(handler)
        },
        hears: (name: string, event: unknown) => handlers.get(name)?.forEach(handler => handler(event)),
    }
}

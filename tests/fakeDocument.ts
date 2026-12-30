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
    /** Tells an element and then each around it of an event, as React does, and says whether one of them prevented it. */
    const tell = async (target: FakeNode, handlerName: string) => {
        let prevented = false
        const event = { target, preventDefault: () => { prevented = true } }
        for (const currentTarget of [target, ...ancestorsOf(target)]) {
            await handlerOf(currentTarget, handlerName)?.({ ...event, currentTarget })
        }
        return { prevented }
    }
    return {
        all,
        labelled,
        render,
        unmount: () => act(() => Promise.resolve(root.unmount())),
        text: () => textOf(body),
        /** The tag of what has the focus, with its label where it has one. It is the body when nothing has it. */
        focused: () => {
            const { activeElement: node } = document
            const { 'aria-label': label = isControl(node) ? textOf(node) : undefined } = propsOf(node)
            return typeof label === 'string' ? `${node.nodeName} ${label}` : node.nodeName
        },
        /** Presses a button, given itself when it has no label. */
        press: (pressed: string | FakeNode) => act(async () => {
            const button = typeof pressed === 'string' ? labelled('BUTTON', pressed) : pressed
            const { disabled, type } = propsOf(button)
            if (disabled || isInert(button)) return
            const { prevented } = await tell(button, 'onClick')
            // A button is one that submits when it says nothing else.
            if (prevented) return
            if (type === undefined || type === 'submit') submitAround(button)
        }),
        /** Comes back to the tab from another one. */
        returnToTab: () => act(() => Promise.resolve(document.hears('visibilitychange', {}))),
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
        tell: (target: FakeNode, handlerName: string) => act(() => tell(target, handlerName)),
        focusOn: (node: FakeNode) => {
            if (node instanceof FakeElement) node.focus()
        },
        chooseFiles: (input: FakeNode, files: File[]) => act(async () => {
            await handlerOf(input, 'onChange')?.({ target: { files }, preventDefault: () => undefined })
        }),
    }
}

export function below(node: FakeNode): FakeNode[] {
    return (node.children ?? []).flatMap(child => [child, ...below(child)])
}

export function textOf(node: FakeNode) {
    return below(node).map(child => child.nodeValue ?? '').join('')
}

/** What was told to an element that is a dialog, first to last. */
export function toldAsDialog(node: FakeNode) {
    return node instanceof FakeElement ? node.toldAsDialog : []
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

function isInBody(node: FakeNode) {
    return ancestorsOf(node).some(ancestor => ancestor.nodeName === 'BODY')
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

/** Whether the browser lets an element have the focus: a modal dialog keeps it from all that is outside the front one. */
function takesFocus(node: FakeNode) {
    if (!(node instanceof FakeElement) || !isInBody(node) || isInert(node) || propsOf(node).disabled) return false
    if (!isControl(node) && !node.hasAttribute('tabindex')) return false
    return node.ownerDocument.focus.modals.at(-1)?.contains(node) ?? true
}

function isControl(node: FakeNode) {
    return ['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(node.nodeName ?? '')
}

type FakeFocus = { focus: { on: FakeNode | null, modals: FakeElement[] } }

class FakeElement {
    nodeType = 1
    namespaceURI = 'http://www.w3.org/1999/xhtml'
    onclick = null
    classList = { add: () => undefined, remove: () => undefined }
    style = { setProperty: () => undefined }
    options: FakeNode[] = []
    defaultValue = ''
    given: string | undefined
    children: FakeNode[] = []
    parentNode: FakeNode | null = null
    ownerDocument: FakeFocus
    nodeName: string
    tagName: string

    constructor(nodeName: string, ownerDocument: FakeFocus) {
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

    get textContent() {
        return textOf(this)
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

    get parentElement() {
        return this.parentNode
    }

    get nextElementSibling() {
        return this.siblingAt(1)
    }

    get previousElementSibling() {
        return this.siblingAt(-1)
    }

    private siblingAt(step: 1 | -1) {
        const elements = (this.parentNode?.children ?? []).filter(node => node.nodeType === 1)
        return elements[elements.indexOf(this) + step] ?? null
    }

    get isConnected() {
        return isInBody(this)
    }

    contains(node: FakeNode) {
        return node === this || below(this).includes(node)
    }

    /** The form an element stands in, whose fields the browser refuses none of. */
    get form() {
        return ancestorsOf(this).find(ancestor => ancestor.nodeName === 'FORM')
    }

    reportValidity() {
        return true
    }

    requestSubmit() {
        handlerOf(this, 'onSubmit')?.({ preventDefault: () => undefined })
    }

    /** Finds nothing, as there is no layout to look something up for. */
    querySelector() {
        return null
    }

    private events = listens()
    addEventListener = this.events.addEventListener
    removeEventListener = this.events.removeEventListener
    setAttribute() {}

    removeAttribute(name: string) {
        if (name === 'tabindex') this.givenTabIndex = undefined
    }

    /** Knows of the attribute that says whether an element takes the focus alone. */
    hasAttribute(name: string) {
        return name === 'tabindex' && (this.givenTabIndex ?? propsOf(this).tabIndex) !== undefined
    }

    private givenTabIndex: number | undefined

    get tabIndex() {
        const { tabIndex = isControl(this) ? 0 : -1 } = propsOf(this)
        return this.givenTabIndex ?? Number(tabIndex)
    }

    set tabIndex(tabIndex: number) {
        this.givenTabIndex = tabIndex
    }

    focus() {
        if (!takesFocus(this)) return
        const { on } = this.ownerDocument.focus
        this.ownerDocument.focus.on = this
        if (on instanceof FakeElement && on !== this) on.events.hears('blur', {})
    }

    blur() {}

    /** What a dialog was told, and whether it stood in the document then. */
    toldAsDialog: { name: 'showModal' | 'show' | 'close', inDocument: boolean }[] = []
    open = false
    private hadFocus: FakeNode | null = null

    /** Takes the focus to the first control in it, as the browser does, and gives it back when it closes. */
    showModal() {
        this.toldAsDialog.push({ name: 'showModal', inDocument: isInBody(this) })
        this.open = true
        this.hadFocus = this.ownerDocument.focus.on
        this.ownerDocument.focus.modals.push(this)
        this.ownerDocument.focus.on = below(this).find(takesFocus) ?? null
    }

    show() {
        this.toldAsDialog.push({ name: 'show', inDocument: isInBody(this) })
        this.open = true
    }

    close() {
        this.toldAsDialog.push({ name: 'close', inDocument: isInBody(this) })
        this.open = false
        const { focus } = this.ownerDocument
        focus.modals = focus.modals.filter(modal => modal !== this)
        if (this.hadFocus && takesFocus(this.hadFocus)) focus.on = this.hadFocus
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
        activeElement: null,
        focus: focusOfNothing(),
        createTextNode: (text: string) => ({ nodeType: 3, nodeValue: text }),
        createElement: (nodeName: string) => new FakeElement(nodeName.toUpperCase(), document),
        createElementNS: (_: string, nodeName: string) => new FakeElement(nodeName, document),
    }
    Object.assign(view, { document })
    const documentElement = new FakeElement('HTML', document)
    Object.assign(document, { documentElement })
    const body = new FakeElement('BODY', document)
    return {
        ...document,
        documentElement,
        body,
        getElementsByTagName: (tag: string) => below(body).filter(node => node.nodeName === tag.toUpperCase()),
        get activeElement() {
            const { on } = document.focus
            return on && takesFocus(on) ? on : body
        },
    }
}

function focusOfNothing(): FakeFocus['focus'] {
    return { on: null, modals: [] }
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

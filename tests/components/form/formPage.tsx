import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { jest } from '@jest/globals'
import { act } from 'react'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }

// What a form reads from the providers of a page, which a test that imports this file first need not mock itself. Its
// action is called with the session of a visitor.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))

type Page = Awaited<ReturnType<typeof mountedInFakeDocument>>
type PageElement = Parameters<typeof propsOf>[0]

/** A form on a page, with the mouse the fake document lacks. The timers are the test's to fake. */
export async function formPage(form: ReactNode) {
    const page = await mountedInFakeDocument(form)
    const mouse = fakeMouse()
    return {
        ...page,
        input: (name: string) => inputOf(page, name),
        leave: (name: string) => page.tell(inputOf(page, name), 'onBlur'),
        /** The mouse going down in the first form of the page, on what is given. */
        mouseDown: (on: MouseTarget) => act(() => Promise.resolve(mouse.downIn(page.all('FORM')[0], on))),
        /** The mouse going up anywhere, and not the moment after it, in which a click lands. */
        mouseUp: () => act(() => Promise.resolve(mouse.up())),
        passed: (milliseconds: number) => act(async () => {
            await jest.advanceTimersByTimeAsync(milliseconds)
        }),
    }
}

/** What the mouse goes down on: a button of the form by default, one that submits it, with the main mouse button. */
export type MouseTarget = {
    on?: 'button' | 'text',
    type?: 'submit' | 'button',
    ofForm?: 'this' | 'another',
    mouseButton?: number,
}

function inputOf(page: Page, name: string) {
    const found = page.all('INPUT').find(input => propsOf(input).name === name)
    if (!found) throw new Error(`No input "${name}".`)
    return found
}

function fakeMouse() {
    const heardUp: (() => void)[] = []
    Object.assign(globalThis, { Element: PressedElement })
    Object.assign(document, {
        addEventListener: (name: string, listener: () => void) => {
            if (name === 'mouseup') heardUp.push(listener)
        },
    })
    return {
        downIn: (form: PageElement, { on = 'button', type = 'submit', ofForm = 'this', mouseButton = 0 }: MouseTarget) => {
            const button = on === 'button' ? { type, form: ofForm === 'this' ? form : {} } : null
            const { onMouseDown } = propsOf(form)
            if (!isHandler(onMouseDown)) throw new Error('The form does not hear the mouse go down.')
            onMouseDown({ button: mouseButton, target: new PressedElement(button), currentTarget: form })
        },
        up: () => heardUp.splice(0).forEach(listener => listener()),
    }
}

function isHandler(value: unknown): value is (event: object) => void {
    return typeof value === 'function'
}

/** What the mouse went down on, inside the button given, if any. */
class PressedElement {
    constructor(private readonly button: object | null) {}

    closest() {
        return this.button
    }
}

import { mountedInFakeDocument, textOf, toldAsDialog } from 'tests/fakeDocument'
import Dialog from '@/components/PopUp/Dialog'
import ConfirmedSubmit from '@/components/UI/ConfirmedSubmit'
import PopUpProvider from '@/contexts/PopUp'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { createRef } from 'react'
import type { ReactNode } from 'react'

const close = jest.fn()
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>
let dialog: ReturnType<typeof page.all>[number]

beforeEach(async () => {
    close.mockClear()
    page = await mountedInFakeDocument(<Dialog close={close} className="box" backdropClassName="backdrop">
        <input type="file" />
    </Dialog>)
    dialog = page.all('DIALOG')[0]
})

afterEach(() => page.unmount())

test('a dialog is opened as a modal one, and closed while it is still in the document', async () => {
    expect(toldAsDialog(dialog)).toEqual([{ name: 'showModal', inDocument: true }])

    await page.render(null)
    expect(page.all('DIALOG')).toEqual([])
    expect(toldAsDialog(dialog)).toEqual([
        { name: 'showModal', inDocument: true },
        { name: 'close', inDocument: true },
    ])
})

test('the button that opened the dialog has the focus first, which is given back to what had it', async () => {
    const triggerRef = createRef<HTMLButtonElement>()
    const trigger = <button ref={triggerRef}>Administrer</button>
    await page.render(trigger)
    const opened = () => page.all('DIALOG').flatMap(toldAsDialog)
    const openedAtFocus: ReturnType<typeof opened>[] = []
    Object.assign(page.labelled('BUTTON', 'Administrer'), { focus: () => openedAtFocus.push(opened()) })

    await page.render(<>
        {trigger}
        <Dialog close={close} triggerRef={triggerRef} className="box" backdropClassName="backdrop">Tekst</Dialog>
    </>)
    expect(openedAtFocus).toEqual([[]])
    expect(opened()).toHaveLength(1)
})

describe('a dialog that is not modal', () => {
    const card = <Dialog key="card" modal={false} close={close} className="box" backdropClassName="backdrop">Kort</Dialog>

    test('is opened as such, and closed by Escape unless a modal one is above it', async () => {
        const listen = jest.spyOn(window, 'addEventListener')
        await page.render(card)
        const told = page.all('DIALOG').flatMap(toldAsDialog)
        const listeners = listen.mock.calls.flatMap(([name, listener]) => (
            name === 'keydown' && typeof listener === 'function' ? [listener] : []
        ))
        listen.mockRestore()
        expect(told).toEqual([{ name: 'show', inDocument: true }])

        const press = (key: string, modalAbove: boolean) => {
            Object.assign(document, { querySelector: () => (modalAbove ? {} : null) })
            listeners.forEach(listener => listener(Object.assign(new Event('keydown'), { key })))
            return close.mock.calls.length
        }
        expect([press('a', false), press('Escape', true), press('Escape', false)]).toEqual([0, 0, 1])
    })

    test('has the focus before it is closed, wherever that was, so that it is given back', async () => {
        await page.render(card)
        const shown = page.all('DIALOG')[0]
        const toldAtFocus: ReturnType<typeof toldAsDialog>[] = []
        Object.assign(shown, { focus: () => toldAtFocus.push([...toldAsDialog(shown)]) })

        await page.render(null)
        expect(toldAtFocus).toEqual([[{ name: 'show', inDocument: true }]])
    })
})

test('a question has the focus on «Nei» once it is open', async () => {
    await page.render(<PopUpProvider>
        <ConfirmedSubmit
            text="Sikker?"
            success={false}
            askingButton={asking => <button {...asking}>Slett</button>}
        />
    </PopUpProvider>)
    const focused: { text: string, opened: number }[] = []
    const focus = jest.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function record(this: HTMLElement) {
        const button = page.all('BUTTON').find(node => Object.is(node, this))
        focused.push({
            text: button ? textOf(button) : '',
            opened: page.all('DIALOG').flatMap(toldAsDialog).length,
        })
    })
    await page.press('Slett')
    focus.mockRestore()

    expect(focused).toEqual([{ text: 'Slett', opened: 0 }, { text: 'Nei', opened: 1 }])
})

describe('the focus, when the browser cannot give it back as the dialog closes', () => {
    const inFront = <Dialog key="front" close={close} className="box" backdropClassName="backdrop"><a>Lenke</a></Dialog>
    const row = <li><button>Slett</button></li>

    test.each([
        ['the next one, for a row in the middle', ['a', 'b', 'c'], 'b', 'LI c'],
        ['the one before, for the last row', ['a', 'b', 'c'], 'c', 'LI b'],
        ['the list, for the only row', ['a'], 'a', 'UL'],
    ])('goes to %s', async (_name, names, deleted, focused) => {
        const list = (shown: string[], opened: ReactNode) => <main>
            <ul>{shown.map(name => <li key={name} aria-label={name}><button>{`Slett ${name}`}</button></li>)}</ul>
            {opened}
        </main>
        await page.render(list(names, null))
        page.focusOn(page.labelled('BUTTON', `Slett ${deleted}`))
        await page.render(list(names, inFront))
        await page.render(list(names.filter(name => name !== deleted), null))

        expect(page.focused()).toBe(focused)
    })

    test('goes to the main content, when the list is gone too', async () => {
        await page.render(<main><ul>{row}</ul></main>)
        page.focusOn(page.labelled('BUTTON', 'Slett'))
        await page.render(<main><ul>{row}</ul>{inFront}</main>)
        expect(page.focused()).toBe('A Lenke')

        await page.render(<main />)
        expect(page.focused()).toBe('MAIN')
    })

    test('goes to a thing that takes it only until it leaves', async () => {
        const other = <a key="other">Annet</a>
        await page.render(<main><ul key="list">{row}</ul><p key="between" />{other}</main>)
        page.focusOn(page.labelled('BUTTON', 'Slett'))
        await page.render(<main><ul key="list">{row}</ul><p key="between" />{other}{inFront}</main>)
        await page.render(<main><p key="between" />{other}</main>)
        expect(page.focused()).toBe('P')

        page.focusOn(page.labelled('A', 'Annet'))
        page.focusOn(page.all('P')[0])
        expect(page.focused()).toBe('A Annet')
    })

    test('goes to the main content of the page that took its place', async () => {
        await page.render(<div key="old">{row}</div>)
        page.focusOn(page.labelled('BUTTON', 'Slett'))
        await page.render(<div key="old">{row}{inFront}</div>)
        await page.render(<main key="new" />)

        expect(page.focused()).toBe('MAIN')
    })

    test('stays in the dialog behind it, where one is still open', async () => {
        const behind = (rows: ReactNode) => <main>
            <Dialog close={close} className="box" backdropClassName="backdrop"><ul>{rows}</ul></Dialog>
        </main>
        await page.render(behind(row))
        await page.render(behind(<>{row}{inFront}</>))
        expect(page.focused()).toBe('A Lenke')

        await page.render(behind(null))
        expect(page.focused()).toBe('UL')
    })

    test('goes to what opened the first of two dialogs that close at once, and not to what is beside it', async () => {
        const withOpened = (opened: ReactNode) => <main><button>Åpne</button><button>Slett</button>{opened}</main>
        const first = (content: ReactNode) => (
            <Dialog close={close} className="box" backdropClassName="backdrop"><button>Spør</button>{content}</Dialog>
        )
        await page.render(withOpened(null))
        page.focusOn(page.labelled('BUTTON', 'Åpne'))
        await page.render(withOpened(first(null)))
        await page.render(withOpened(first(inFront)))
        expect(page.focused()).toBe('A Lenke')

        await page.render(withOpened(null))
        expect(page.focused()).toBe('BUTTON Åpne')
    })

    test('goes nowhere when nothing had it, as when a key opened the dialog', async () => {
        await page.render(<main />)
        await page.render(<main>{inFront}</main>)
        await page.render(<main />)

        expect(page.focused()).toBe('BODY')
    })
})

test('the focus goes to an open dialog when what had it in there is taken away', async () => {
    const withContent = (content: ReactNode) => (
        <Dialog close={close} className="box" backdropClassName="backdrop">{content}</Dialog>
    )
    await page.render(null)
    await page.render(withContent(<a>Lisens</a>))
    expect(page.focused()).toBe('A Lisens')

    await page.render(withContent('Ingen lisens'))
    expect(page.focused()).toBe('DIALOG')
})

describe('a row that asks before it is deleted leaves the focus to its list', () => {
    const list = (rows: ReactNode) => <PopUpProvider><main><ul>{rows}</ul></main></PopUpProvider>
    const row = <ConfirmedSubmit
        text="Sikker?"
        success={false}
        askingButton={asking => <button {...asking}>Slett</button>}
    />

    test.each([
        ['with the question open', ['Slett'], 'BUTTON Nei'],
        ['after the question has closed', ['Slett', 'Nei'], 'BUTTON Slett'],
    ])('when it goes %s', async (_name, presses, focused) => {
        await page.render(list(row))
        for (const pressed of presses) await page.press(pressed)
        expect(page.focused()).toBe(focused)

        await page.render(list(null))
        expect(page.focused()).toBe('UL')
    })
})

describe('Escape', () => {
    test('closes the dialog through the page and not by the browser alone', async () => {
        expect(await page.tell(dialog, 'onCancel')).toEqual({ prevented: true })

        expect(close).toHaveBeenCalledTimes(1)
    })

    test('is not mistaken for a file input inside that tells of a cancelled choice', async () => {
        expect(await page.tell(page.all('INPUT')[0], 'onCancel')).toEqual({ prevented: false })

        expect(close).not.toHaveBeenCalled()
    })
})

describe('a press', () => {
    test.each([
        ['outside the box closes the dialog as it ends', 'DIALOG', 'DIALOG', 1],
        ['inside the box does not', 'DIV', 'DIV', 0],
        // The browser tells of the click at what holds both ends of the press.
        ['that begins inside the box and ends outside it does not', 'DIV', 'DIALOG', 0],
    ])('%s', async (_name, beginsIn, clicks, closes) => {
        await page.tell(page.all(beginsIn)[0], 'onPointerDown')
        expect(close).not.toHaveBeenCalled()
        await page.tell(page.all(clicks)[0], 'onClick')

        expect(close).toHaveBeenCalledTimes(closes)
    })
})

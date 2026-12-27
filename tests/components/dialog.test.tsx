import { mountedInFakeDocument, textOf, toldAsDialog } from 'tests/fakeDocument'
import Dialog from '@/components/PopUp/Dialog'
import ConfirmedSubmit from '@/components/UI/ConfirmedSubmit'
import PopUpProvider from '@/contexts/PopUp'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { createRef } from 'react'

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

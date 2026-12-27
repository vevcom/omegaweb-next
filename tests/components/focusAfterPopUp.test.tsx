import { mountedInFakeDocument, textOf } from 'tests/fakeDocument'
import { DomainContext } from '@/lib/sites/context'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act, useState } from 'react'

const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')

// The router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = Promise.all([
    import('@/contexts/PopUp'),
    import('@/components/PopUp/PopUp'),
    import('@/components/UI/ConfirmedSubmit'),
])
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    const [{ default: PopUpProvider }, { default: PopUp }, { default: ConfirmedSubmit }] = await loading

    function Removal() {
        const [success, setSuccess] = useState(false)
        return <form onSubmit={() => setSuccess(true)}>
            <ConfirmedSubmit
                text="Sikker?"
                success={success}
                askingButton={asking => <button {...asking}>Slett</button>}
            />
            <button type="button" onClick={() => setSuccess(false)}>Endre</button>
        </form>
    }

    page = await mountedInFakeDocument(<PopUpProvider>
        <PopUp popUpKey="admin" showButtonContent="Administrer">
            <Removal />
            <button type="button">Noe annet</button>
        </PopUp>
        <button type="button">Utenfor</button>
    </PopUpProvider>)
    await page.press('Administrer')
})

afterEach(async () => {
    await page.unmount()
})

describe('a press outside a pop-up', () => {
    test.each(['mouse', 'tap'] as const)('gives the focus back to the button that opened it, by %s', async by => {
        await page.pressOutside(by)

        expectClosed()
        expectFocusOn('Administrer')
    })

    test.each(['mouse', 'tap'] as const)('leaves the focus on what was pressed when that takes it, by %s', async by => {
        await page.pressOutside(by, page.labelled('BUTTON', 'Utenfor'))

        expectClosed()
        expectFocusOn('Utenfor')
    })

    test('that was a swipe does not move the focus at the next press', async () => {
        await page.pressOutside('swipe')
        expectClosed()
        expectFocusOn('Administrer')

        await page.pressOutside('tap')
        expect(page.focused().nodeName).toBe('BODY')
    })

    test('by a tap clicks nothing beneath', async () => {
        expect(await page.tapWhatGoes()).toEqual({ clicks: false })

        expectClosed()
        expectFocusOn('Administrer')
    })
})

describe('a question asked inside a pop-up', () => {
    beforeEach(async () => {
        await page.press('Slett')
    })

    test('has the focus, so Escape closes this pop-up alone and gives the focus back', async () => {
        expectFocusOn('Nei')

        expect(await page.releaseKeyIn(page.focused(), 'Escape')).toEqual({ reachedWindow: false })
        expectFocusOn('Administrer')
    })

    test('answered no gives the focus back to the button that asked', async () => {
        await page.press('Nei')

        expectFocusOn('Slett')
    })

    describe('answered yes', () => {
        beforeEach(() => {
            jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] })
        })

        afterEach(() => {
            jest.useRealTimers()
        })

        test('gives the focus back once it closes', async () => {
            await page.press('Ja')
            expect(shownButtons()).not.toContain('Slett')
            await untilClosed()

            expectFocusOn('Slett')
        })

        test('leaves the focus where the user has moved it since', async () => {
            expectFocusOn('Nei')
            await page.press('Ja')
            await page.press('Noe annet')
            await untilClosed()

            expectFocusOn('Noe annet')
        })

        test('closes at once when a change ends the success', async () => {
            await page.press('Ja')
            await page.press('Endre')

            expect(shownButtons()).toContain('Slett')
        })
    })
})

function expectFocusOn(label: string) {
    const focused = page.focused()
    expect([focused.nodeName, textOf(focused)]).toEqual(['BUTTON', label])
}

function expectClosed() {
    expect(shownButtons()).toEqual(['Administrer', 'Utenfor'])
}

function shownButtons() {
    return page.all('BUTTON').map(textOf)
}

/** Lets the time run that the answer is shown before the question closes. */
async function untilClosed() {
    await act(() => jest.advanceTimersByTimeAsync(2000))
    expect(shownButtons()).toContain('Slett')
}

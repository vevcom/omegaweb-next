import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { DomainContext } from '@/lib/sites/context'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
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

beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] })
})

afterEach(async () => {
    await page.unmount()
    jest.useRealTimers()
})

test('a question answered yes again as the check mark shows waits with the second save, and closes after it', async () => {
    const [{ default: PopUpProvider }, { default: PopUp }, { default: ConfirmedSubmit }] = await loading

    function Removal() {
        const [state, setState] = useState('idle')
        return <form onSubmit={() => setState('pending')}>
            <ConfirmedSubmit
                text="Sikker?"
                pending={state === 'pending'}
                success={state === 'succeeded'}
                takesPress
                askingButton={asking => <button {...asking}>Slett</button>}
            />
            <button type="button" onClick={() => setState('succeeded')}>Svar</button>
        </form>
    }

    page = await mountedInFakeDocument(<PopUpProvider>
        <PopUp popUpKey="admin" showButtonContent="Administrer"><Removal /></PopUp>
    </PopUpProvider>)
    await page.press('Administrer')
    await page.press('Slett')
    await page.press(yes())
    await page.press('Svar')
    await page.press(yes())
    expect(asks()).toBe(true)

    await page.press('Svar')
    await act(() => jest.advanceTimersByTimeAsync(999))
    expect(asks()).toBe(true)
    await act(() => jest.advanceTimersByTimeAsync(1))
    expect(asks()).toBe(false)
})

test.each([true, false])('a question outside a pop-up takes a yes as the check mark shows: %s', async takesPress => {
    const [{ default: PopUpProvider }, , { default: ConfirmedSubmit }] = await loading
    const onSubmit = jest.fn()
    page = await mountedInFakeDocument(<PopUpProvider>
        <form onSubmit={onSubmit}>
            <ConfirmedSubmit
                text="Sikker?"
                success
                takesPress={takesPress}
                askingButton={asking => <button {...asking}>Slett</button>}
            />
        </form>
    </PopUpProvider>)
    await page.press('Slett')

    expect(propsOf(yes())['aria-disabled']).toBe(!takesPress)
    await page.press(yes())
    expect(onSubmit).toHaveBeenCalledTimes(takesPress ? 1 : 0)
})

/** The button beside "Nei", which has a check mark or a wait in place of its label. */
function yes() {
    const buttons = page.all('BUTTON')
    return buttons[buttons.findIndex(button => textOf(button) === 'Nei') + 1]
}

function asks() {
    return page.all('BUTTON').some(button => textOf(button) === 'Nei')
}

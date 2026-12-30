import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockRouter = { refresh: jest.fn(), push: jest.fn() }

// The session, the router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/steder/a' }) }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
const loading = Promise.all([
    import('./submitterFixtures'),
    import('@/components/Form/Form'),
    import('@/contexts/PopUp'),
    import('@/components/PopUp/PopUp'),
])

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>
let answer: () => void

beforeEach(async () => {
    const [{ received }] = await loading
    received.create.length = 0
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] })
})

afterEach(async () => {
    await page.unmount()
    jest.useRealTimers()
})

test.each([
    { form: 'in a pop-up that closes', inPopUp: true, withIcon: false, name: 'a' },
    { form: 'that goes to another page', inPopUp: false, withIcon: false, name: 'b' },
    { form: 'with an icon button, in a pop-up that closes', inPopUp: true, withIcon: true, name: 'd' },
    { form: 'with an icon button, that goes to another page', inPopUp: false, withIcon: true, name: 'e' },
])('yes to the open question of a form $form sends no second save', async ({ inPopUp, withIcon, name }) => {
    const [{ received }] = await loading
    await mounted(inPopUp, withIcon)
    await page.typeIn(page.all('INPUT')[0], name)
    await page.press('Opprett')
    await page.press('Ja')
    await page.press('Nei')
    await page.typeIn(page.all('INPUT')[0], 'c')
    await page.press('Opprett')
    await act(() => Promise.resolve(answer()))
    expect(received.create).toEqual([{ name }])
    expect(page.text()).toContain('Sikker?')
    expect(propsOf(page.all('FORM')[0]).inert).toBe(true)

    expect(propsOf(yes())['aria-disabled']).toBe(true)
    const [placedButton] = page.all('BUTTON').filter(button => propsOf(button).type === 'submit')
    expect(propsOf(placedButton)['aria-disabled']).toBe(true)
    await page.tell(yes(), 'onClick')
    await act(() => Promise.resolve(answer()))
    expect(received.create).toEqual([{ name }])
})

async function mounted(inPopUp: boolean, withIcon: boolean) {
    const [{ CreateSubmitter }, { Form }, { default: PopUpProvider }, { default: PopUp }] = await loading
    const beforeSave = () => new Promise<void>(resolve => {
        answer = resolve
    })
    const mount = {
        submitter: CreateSubmitter,
        navigateWith: '/steder',
        closePopUpOnSuccess: inPopUp ? 'create' : undefined,
    }
    const iconButton = <Form.SubmitButton.Icon.Delete label="Opprett" confirmation="Sikker?" />
    const form = withIcon
        ? <Form.Form {...mount} props={{ beforeSave, button: iconButton }} submitButton={false} />
        : <Form.Form {...mount} props={{ beforeSave }} confirmation="Sikker?" />
    page = await mountedInFakeDocument(<PopUpProvider>
        {inPopUp ? <PopUp popUpKey="create" showButtonContent="Åpne">{form}</PopUp> : form}
    </PopUpProvider>)
    if (inPopUp) await page.press('Åpne')
}

/** The button beside "Nei", which has a check mark or a wait in place of its label. */
function yes() {
    const buttons = page.all('BUTTON')
    return buttons[buttons.findIndex(button => textOf(button) === 'Nei') + 1]
}

import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockRouter = { refresh: jest.fn(), push: jest.fn() }

// The session, the router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/committees' }) }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
const loading = Promise.all([import('./refreshFixtures'), import('@/components/Form/Form')])

const answer = jest.fn<(name: string) => Promise<void>>()
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    const [{ server }] = await loading
    server.answer = answer
    answer.mockReset().mockResolvedValue(undefined)
    mockRouter.refresh.mockReset()
})

afterEach(() => page.unmount())

describe('a form that saves itself', () => {
    test('takes the default values given later', async () => {
        await mount(await renaming({ autosave: true, defaultValues: { name: 'before' } }))
        await page.render(await renaming({ autosave: true, defaultValues: { name: 'after' } }))
        expect(propsOf(input()).value).toBe('after')
    })

    test('refreshes the page after a save when it is given to', async () => {
        await mount(await renaming({ autosave: true, refreshOnSuccess: true }))
        await typedAndLeft('Kari')
        expect(answer.mock.calls).toEqual([['Kari']])
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    })

    test('saves with the props of its last render, and not of its first', async () => {
        await mount(await renaming({ autosave: true, refreshOnSuccess: true }))
        await page.render(await renaming({ autosave: true }))
        await typedAndLeft('Kari')
        expect(answer.mock.calls).toEqual([['Kari']])
        expect(mockRouter.refresh).not.toHaveBeenCalled()
    })

    test('lays its error over what is below it when it keeps no room for it', async () => {
        answer.mockRejectedValue(new Error('Refused by the test.'))
        await mount(await renaming({ autosave: true }))
        await typedAndLeft('Kari')
        expect(errorsOfForm()).toEqual([{ laidOver: false }])

        await page.render(await renaming({ autosave: true, errorRoom: false }))
        expect(errorsOfForm()).toEqual([{ laidOver: true }])
    })
})

test('Enter in a disabled form with no button of its own sends nothing', async () => {
    const enterWhen = async (disabled: boolean) => {
        await page.render(await renaming({ disabled, submitButton: false, defaultValues: { name: 'Kari' } }))
        await page.pressEnterIn(input())
    }
    await mount(null)
    await enterWhen(true)
    expect(answer).not.toHaveBeenCalled()
    await enterWhen(false)
    expect(answer).toHaveBeenCalledTimes(1)
})

type Given = { refreshOnSuccess?: boolean, submitButton?: false, defaultValues?: { name: string } } & (
    { autosave: true, errorRoom?: false } | { disabled: boolean }
)

async function renaming(given: Given) {
    const [{ RenameWithFieldSubmitter }, { Form }] = await loading
    return <Form.Form submitter={RenameWithFieldSubmitter} {...given} />
}

async function mount(form: ReactNode) {
    page = await mountedInFakeDocument(form)
}

async function typedAndLeft(name: string) {
    await page.typeIn(input(), name)
    await page.tell(input(), 'onBlur')
}

function input() {
    return page.all('INPUT')[0]
}

/** The alerts that say something and stand in no field. */
function errorsOfForm() {
    return page.all('P')
        .map(propsOf)
        .filter(({ role, children }) => role === 'alert' && typeof children === 'string')
        .map(({ style }) => ({ laidOver: JSON.stringify(style ?? {}).includes('positionAnchor') }))
}

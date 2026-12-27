import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockRouter = { refresh: jest.fn(), push: jest.fn() }

// The session, the router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => ({ path: '/committees/a/admin' }),
}))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
const loading = Promise.all([import('./refreshFixtures'), import('@/components/Form/Form')])

beforeEach(() => {
    mockRouter.push.mockClear()
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] })
})

afterEach(() => {
    jest.useRealTimers()
})

test('a second save refused once its form is gone does not take the reader back to the page of the form', async () => {
    await refusedOnceGone({ firstSaved: 'a/admin' })
    expect(mockRouter.push).not.toHaveBeenCalled()
})

test('a second save refused once its form is gone leaves the page when the save before was to leave it', async () => {
    await refusedOnceGone({ firstSaved: 'b' })
    expect(mockRouter.push.mock.calls).toEqual([['/committees/b']])
})

/** Saves twice, what is typed during the first save being the second, which is refused after the form is gone. */
async function refusedOnceGone({ firstSaved }: { firstSaved: string }) {
    const [{ RenameWithFieldAndGoSubmitter, server }, { Form }] = await loading
    const answers: { saves: () => void, refuses: () => void }[] = []
    server.answer = () => new Promise((resolve, reject) => {
        answers.push({ saves: resolve, refuses: () => reject(new Error('Refused by the test.')) })
    })
    const page = await mountedInFakeDocument(
        <Form.Form submitter={RenameWithFieldAndGoSubmitter} navigateWith="/committees" />
    )
    await page.typeIn(page.all('INPUT')[0], firstSaved)
    await submit()
    await page.typeIn(page.all('INPUT')[0], 'c')
    await act(() => Promise.resolve(answers[0].saves()))
    await submit()
    await act(() => jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME))
    expect(mockRouter.push).not.toHaveBeenCalled()

    await page.unmount()
    answers[1].refuses()
    await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)

    /** Also when the form takes no input, as "Ja" of a question asked outside it does. */
    function submit() {
        const { onSubmit } = propsOf(page.all('FORM')[0])
        if (!isHandler(onSubmit)) throw new Error('The form cannot be submitted.')
        return act(() => {
            void onSubmit({ preventDefault: () => undefined })
            return Promise.resolve()
        })
    }
}

function isHandler(handler: unknown): handler is (event: { preventDefault: () => void }) => unknown {
    return typeof handler === 'function'
}

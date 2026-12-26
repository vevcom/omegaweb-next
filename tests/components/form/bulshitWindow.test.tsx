import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { PopUpContext } from '@/contexts/PopUp'
import { prisma } from '@/prisma-pn-client-instance'
import { userPrivateSelection } from '@/services/users/constants'
import { userOperations } from '@/services/users/operations'
import { afterEach, beforeAll, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as FormStoreModule from '@/components/Form/formStore'
import type { FormStore } from '@/components/Form/formStore'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type { AnySession } from '@/auth/session/Session'
import type { PropTypes as PopUpProps } from '@/components/PopUp/PopUp'
import type { FormEvent } from 'react'

const mockSignedIn: { loading: false, session: AnySession } = { loading: false, session: Session.empty() }
const mockCreate = jest.fn(() => Promise.resolve({ success: true, data: undefined }))
const mockRouter = { refresh: jest.fn() }
const mockPopUpKeys: PopUpProps['popUpKey'][] = []
const mockStores: FormStore[] = []
const mockForms: { onSubmit: (event: Pick<FormEvent, 'preventDefault'>) => Promise<void> }[] = []

// The session, the router and the page are read from providers a page has, and a pop-up is rendered as if it were
// open. The form is imported after the mocks, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedIn }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/bulshit' }) }))
jest.mock('../../../src/app/_capabilities/bulshit/actions', () => ({ createBulshitAction: () => mockCreate() }))
jest.mock('../../../src/app/_components/PopUp/PopUp', () => ({
    __esModule: true,
    default: ({ popUpKey, children }: PopUpProps) => {
        mockPopUpKeys.push(popUpKey)
        return children
    },
}))
// A render on the server keeps no element, so the form's store and the props of its <form> are taken as they are
// made, for the test to type and press as a user would.
jest.mock('../../../src/app/_components/Form/formStore', () => {
    const actual = jest.requireActual<typeof FormStoreModule>('../../../src/app/_components/Form/formStore')
    return {
        ...actual,
        createFormStore: (...args: Parameters<typeof actual.createFormStore>) => {
            const store = actual.createFormStore(...args)
            mockStores.push(store)
            return store
        },
    }
})
jest.mock('react/jsx-runtime', () => {
    const actual = jest.requireActual<typeof JsxRuntime>('react/jsx-runtime')
    return {
        ...actual,
        jsx: (...args: Parameters<typeof actual.jsx>) => actual.jsx(...mockTakingForms(args)),
        jsxs: (...args: Parameters<typeof actual.jsxs>) => actual.jsxs(...mockTakingForms(args)),
    }
})
jest.mock('react/jsx-dev-runtime', () => {
    const actual = jest.requireActual<typeof JsxDevRuntime>('react/jsx-dev-runtime')
    return { ...actual, jsxDEV: (...args: Parameters<typeof actual.jsxDEV>) => actual.jsxDEV(...mockTakingForms(args)) }
})
const loading = import('@/app/(omegaweb)/bulshit/CreateBulshitForm')
let posterId: number

beforeAll(async () => {
    await loading
    const { id } = await userOperations.create.internalCall({
        data: {
            email: 'bulshit@omega.ntnu.no',
            firstname: 'Test',
            lastname: 'Testesen',
            username: 'bulshit',
            emailVerified: new Date().toISOString(),
        },
    })
    posterId = id
    const user = await prisma.user.findUniqueOrThrow({ where: { id }, select: userPrivateSelection })
    mockSignedIn.session = Session.fromJsObject({ user, permissions: ['BULSHIT_WRITE'], memberships: [] })
})

afterEach(() => {
    jest.useRealTimers()
})

test('the window closes after a Bulshit is posted, before a second press could post it again', async () => {
    const { default: CreateBulshitForm } = await loading
    const remove = jest.fn()
    renderToStaticMarkup(
        <PopUpContext.Provider value={{ show: () => undefined, remove, keyOfCurrentNode: undefined, container: null }}>
            <CreateBulshitForm bulshitPosterId={posterId} />
        </PopUpContext.Provider>
    )
    const [store] = mockStores
    store.mount('quote', '')
    store.setValue('quote', 'en test er skrevet')
    jest.useFakeTimers()

    await press()
    await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME - 1)
    await press()

    expect(mockCreate).toHaveBeenCalledTimes(1)
    expect(remove).toHaveBeenCalledWith(mockPopUpKeys[0])
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
})

function press() {
    return mockForms[0].onSubmit({ preventDefault: () => undefined })
}

function mockTakingForms<Args extends unknown[]>(args: Args): Args {
    const [type, props] = args
    if (type === 'form' && hasSubmit(props)) mockForms.push(props)
    return args
}

function hasSubmit(props: unknown): props is (typeof mockForms)[number] {
    return typeof props === 'object' && props !== null && 'onSubmit' in props && typeof props.onSubmit === 'function'
}

import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { PopUpContext } from '@/contexts/PopUp'
import { prisma } from '@/prisma-pn-client-instance'
import { userPrivateSelection } from '@/services/users/constants'
import { userOperations } from '@/services/users/operations'
import { beforeAll, beforeEach, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as FormStoreModule from '@/components/Form/formStore'
import type { FormStore } from '@/components/Form/formStore'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type { AnySession } from '@/auth/session/Session'
import type { SearchParams } from '@/app/ServerPage'
import type { PropTypes as PopUpProps } from '@/components/PopUp/PopUp'
import type { FormEvent, ReactNode } from 'react'

const mockSignedIn: { loading: false, session: AnySession } = { loading: false, session: Session.empty() }
const mockRouter = { refresh: jest.fn() }
const mockPopUpKeys: PopUpProps['popUpKey'][] = []
const mockStores: FormStore[] = []
const mockForms: { onSubmit: (event: Pick<FormEvent, 'preventDefault'>) => Promise<void> }[] = []

// The session, the router and the address are read from the request or from providers, and a pop-up is rendered as if
// it were open. The pages are imported after the mocks, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedIn }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedIn.session) },
}))
jest.mock('../../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSignedIn.session) },
}))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/admin' }) }))
jest.mock('../../../src/app/ServerPage', () => ({
    serverPage: ({ operation, render }: MockedPage) => ({
        page: async () => render({ data: await operation({ session: mockSignedIn.session }) }),
    }),
}))
jest.mock('../../../src/app/_components/PageWrapper/PageWrapper', () => ({
    __esModule: true,
    default: ({ headerItem, children }: { headerItem?: ReactNode, children: ReactNode }) => <>{headerItem}{children}</>,
}))
jest.mock('../../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('../../../src/app/_components/PopUp/PopUp', () => ({
    __esModule: true,
    default: ({ popUpKey, children }: PopUpProps) => {
        mockPopUpKeys.push(popUpKey)
        return children
    },
}))
// A render on the server keeps no element, so each form's store and the props of its <form> are taken as they are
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

beforeAll(async () => {
    const { id } = await userOperations.create.internalCall({
        data: {
            email: 'windows@omega.ntnu.no',
            firstname: 'Test',
            lastname: 'Testesen',
            username: 'windows',
            emailVerified: new Date().toISOString(),
        },
    })
    const user = await prisma.user.findUniqueOrThrow({ where: { id }, select: userPrivateSelection })
    mockSignedIn.session = Session.fromJsObject({
        user,
        permissions: ['CABIN_ADMIN', 'CABIN_USE', 'LICENSE_ADMIN'],
        memberships: [],
    })
})

beforeEach(() => {
    mockPopUpKeys.length = 0
    mockStores.length = 0
    mockForms.length = 0
})

test('the window for a new cabin product closes before a second press could make another of the same', async () => {
    const { default: page } = await import('@/app/(omegaweb)/admin/cabin-product/page')
    await expectClosedOnceSaved(page, { name: 'Samme seng', type: 'BED', amount: 2 })

    expect(await prisma.cabinProduct.count({ where: { name: 'Samme seng' } })).toBe(1)
}, 15_000)

test('the window a license is changed in closes once it is saved', async () => {
    await prisma.license.create({ data: { name: 'Gammelt navn', link: 'https://omega.ntnu.no' } })
    const { default: page } = await import('@/app/(omegaweb)/admin/licenses/page')
    await expectClosedOnceSaved(page, { name: 'Nytt navn' })
}, 15_000)

/** Saves in the first window of the page, presses again just before the check mark is gone, and expects it closed. */
async function expectClosedOnceSaved(page: Page, values: Record<string, unknown>) {
    const remove = jest.fn()
    renderToStaticMarkup(
        <PopUpContext.Provider value={{ show: () => undefined, remove, keyOfCurrentNode: undefined, container: null }}>
            {await draw(page)}
        </PopUpContext.Provider>
    )
    const [store] = mockStores
    for (const [name, value] of Object.entries(values)) {
        store.mount(name, '')
        store.setValue(name, value)
    }
    await press()
    await new Promise(resolve => setTimeout(resolve, SUCCESS_FEEDBACK_TIME - 500))
    await press()

    expect(remove).toHaveBeenCalledWith(mockPopUpKeys[0])
}

function press() {
    return mockForms[0].onSubmit({ preventDefault: () => undefined })
}

function draw(page: Page) {
    return page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
}

function mockTakingForms<Args extends unknown[]>(args: Args): Args {
    const [type, props] = args
    if (type === 'form' && hasSubmit(props)) mockForms.push(props)
    return args
}

function hasSubmit(props: unknown): props is (typeof mockForms)[number] {
    return typeof props === 'object' && props !== null && 'onSubmit' in props && typeof props.onSubmit === 'function'
}

type Page = (props: { params: Promise<object>, searchParams: Promise<SearchParams> }) => Promise<ReactNode>

type MockedPage = {
    operation: (args: { session: AnySession }) => Promise<unknown>,
    render: (args: { data: unknown }) => ReactNode,
}

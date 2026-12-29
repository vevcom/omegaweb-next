import { isHandler, mountedInFakeDocument, propsOf, until } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { userPrivateSelection } from '@/services/users/constants'
import { userOperations } from '@/services/users/operations'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { AnySession } from '@/auth/session/Session'
import type { SearchParams } from '@/app/ServerPage'
import type { ReactNode } from 'react'

const mockSignedIn: { loading: false, session: AnySession } = { loading: false, session: Session.empty() }
const mockRouter = { refresh: jest.fn() }

// The session, the router and the address are read from the request or from providers. The pages are imported after the
// mocks, since an import at the top is run before them.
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
    default: ({ createItem, children }: { createItem?: ReactNode, children: ReactNode }) => <>{createItem}{children}</>,
}))
jest.mock('../../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))

// The window stays for two seconds after the save.
jest.setTimeout(15_000)

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>
let userId: number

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
    userId = id
    mockSignedIn.session = testSession({
        user: await prisma.user.findUniqueOrThrow({ where: { id }, select: userPrivateSelection }),
        permissions: [
            'BULSHIT_WRITE', 'CABIN_ADMIN', 'CABIN_USE', 'LICENSE_ADMIN', 'STUDY_PROGRAMME_ADMIN', 'STUDY_PROGRAMME_USE',
        ],
    })
})

afterEach(async () => {
    await page.unmount()
    mockRouter.refresh.mockReset()
})

describe('the window closes once it is saved, before a second press could save it again, and the list shows it', () => {
    test('a new Bulshit', async () => {
        const { default: CreateBulshitForm } = await import('@/app/(omegaweb)/bulshit/CreateBulshitForm')
        await expectSavedOnceAndClosed({
            draw: () => Promise.resolve(<CreateBulshitForm bulshitPosterId={userId} />),
            values: { quote: 'en test er skrevet' },
        })
        expect(await prisma.bulshit.count({ where: { quote: 'en test er skrevet' } })).toBe(1)
    })

    test('a new cabin product', async () => {
        const { default: products } = await import('@/app/(omegaweb)/admin/cabin-product/page')
        await expectSavedOnceAndClosed({
            draw: () => drawn(products),
            values: { name: 'Ny seng' },
            listed: 'Ny seng',
        })
        expect(await prisma.cabinProduct.count({ where: { name: 'Ny seng' } })).toBe(1)
    })

    test('a new study programme', async () => {
        const { default: studyProgrammes } = await import('@/app/(omegaweb)/admin/study-programmes/page')
        await expectSavedOnceAndClosed({
            draw: () => drawn(studyProgrammes),
            values: { name: 'Nytt studium', code: 'NYTT' },
            listed: 'Nytt studium',
        })
    })

    test('a changed license', async () => {
        await prisma.license.create({ data: { name: 'Gammelt navn', link: 'https://omega.ntnu.no' } })
        const { default: licenses } = await import('@/app/(omegaweb)/admin/licenses/page')
        await expectSavedOnceAndClosed({
            draw: () => drawn(licenses),
            opens: 'Innstillinger for Gammelt navn',
            values: { name: 'Nytt navn' },
            listed: 'Nytt navn',
        })
    })
})

/**
 * Saves in a window of the page and presses again for as long as the window is open. The window is then to close and the
 * page to be read anew, once, with what was saved in its list.
 */
async function expectSavedOnceAndClosed({ draw, opens, values, listed }: {
    draw: () => Promise<ReactNode>,
    /** The button that opens the window, which is the first of the page when none is named. */
    opens?: string,
    values: Record<string, string>,
    listed?: string,
}) {
    const { default: PopUpProvider } = await import('@/contexts/PopUp')
    page = await mountedInFakeDocument(<PopUpProvider>{await draw()}</PopUpProvider>)
    if (listed) expect(page.text()).not.toContain(listed)
    mockRouter.refresh.mockImplementation(async () => page.render(<PopUpProvider>{await draw()}</PopUpProvider>))

    await page.press(opens ?? page.all('BUTTON')[0])
    for (const [name, value] of Object.entries(values)) await page.typeIn(field(name), value)
    await submit()
    await submit()
    expect(windows()).toHaveLength(1)

    await until(async () => {
        if (windows().length > 0) await submit()
        return windows().length === 0
    })
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    if (listed) await until(() => page.text().includes(listed))
}

/** Submits the form of the window, also when it takes no input, and waits for what it sends. */
function submit() {
    const { onSubmit } = propsOf(page.all('FORM')[0])
    if (!isHandler(onSubmit)) throw new Error('The window has no form to submit.')
    return act(async () => {
        await onSubmit({ preventDefault: () => undefined })
    })
}

function windows() {
    return page.all('DIV').filter(div => propsOf(div).role === 'dialog')
}

/** The first of the page is in the window, which is drawn before what is behind it. */
function field(name: string) {
    const found = ['INPUT', 'TEXTAREA', 'SELECT'].flatMap(page.all).find(input => propsOf(input).name === name)
    if (!found) throw new Error(`No field ${name}.`)
    return found
}

async function drawn(serverPage: Page) {
    return await serverPage({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
}

type Page = (props: { params: Promise<object>, searchParams: Promise<SearchParams> }) => Promise<ReactNode>

type MockedPage = {
    operation: (args: { session: AnySession }) => Promise<unknown>,
    render: (args: { data: unknown }) => ReactNode,
}

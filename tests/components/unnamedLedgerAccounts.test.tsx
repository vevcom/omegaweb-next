import { createAdministrators } from 'tests/eventSetup'
import { mountedInFakeDocument, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { ReactNode } from 'react'

const mockSession = {
    loading: false,
    session: testSession({ permissions: ['EVENT_ADMIN', 'SHOP_ADMIN', 'CABIN_ADMIN', 'LEDGER_ADMIN', 'LEDGER_USE'] }),
}
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')

// What a page's providers give is given by mocks, the cabin's pop-up stands open, no card is paid with and the end of
// a list is in view. What is shown is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSession.session) },
}))
jest.mock('react-intersection-observer', () => ({ useInView: () => [() => undefined, true] }))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../src/app/_components/HeaderItems/HeaderItemPopUp', () => ({
    SettingsHeaderItemPopUp: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('../../src/app/_components/Ledger/Modals/CardPayment', () => ({ __esModule: true, default: () => null }))
const loadingShop = import('@/app/(omegaweb)/shop/[shop]/ConnectShopToLedgerForm')
const loadingCabin = import('@/app/(omegaweb)/cabin/book/ConnectCabinToLedgerForm')
const loadingSetup = import('./setupFormFixtures')
const loadingList = import('@/components/Ledger/Accounts/LedgerAccountList')
const loadingDetails = import('@/components/Ledger/Accounts/EditLedgerAccountDetailsForm')

const ownership = { userId: null, groupIds: [] }
const linked = { id: 7, name: '', ownership }
const ledgerAccounts = [
    linked,
    { id: 8, name: null, ownership },
    { id: 9, name: 'Kiosken', ownership },
    { id: 10, name: '  ', ownership },
]
const names = ['Konto 7', 'Konto 8', 'Kiosken', 'Konto 10']
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

afterEach(async () => {
    await page.unmount()
})

describe('a ledger account whose name is empty is named by its number', () => {
    test('in the list of the accounts', async () => {
        const accounts = await prisma.ledgerAccount.createManyAndReturn({
            data: [null, '', '  ', 'Kiosken'].map(name => ({ type: 'GROUP', name })),
        })
        const { default: LedgerAccountList } = await loadingList
        page = await mountedInFakeDocument(<LedgerAccountList />)
        await until(() => page.all('A').length === accounts.length)

        expect(page.all('A').map(textOf).sort()).toEqual(
            ['Kiosken', ...accounts.slice(0, 3).map(({ id }) => `Konto ${id}`)].sort()
        )
    })

    test('where a shop is linked to one', async () => {
        const { default: ConnectShopToLedgerForm } = await loadingShop
        page = await mountedInFakeDocument(<ConnectShopToLedgerForm
            shop={{
                id: 1,
                ledgerAccountId: linked.id,
                ledgerAccount: linked,
                visibility: { adminLevel: { requirements: [] }, regularLevel: { requirements: [] } },
            }}
            ledgerAccounts={ledgerAccounts}
        />)

        expect(page.all('P').map(textOf)).toContain('Konto: Konto 7')
        expect(offered()).toEqual(expect.arrayContaining(names))
    })

    test('where the cabin is', async () => {
        const { default: ConnectCabinToLedgerForm } = await loadingCabin
        page = await mountedInFakeDocument(
            <ConnectCabinToLedgerForm ledgerAccount={linked} ledgerAccounts={ledgerAccounts} />
        )

        expect(page.all('P').map(textOf)).toContain('Konto: Konto 7')
        expect(offered()).toEqual(expect.arrayContaining(names))
    })

    test('where an event is', async () => {
        const { setupOf, SetupFormInPopUp } = await loadingSetup
        const setup = await setupOf(await eventWithPayment())
        page = await mountedInFakeDocument(<SetupFormInPopUp {...setup} ledgerAccounts={ledgerAccounts} />)
        await page.press('Administrer')

        expect(offered()).toEqual(expect.arrayContaining(names))
    })
})

test('an account whose name is emptied in the form is stored with none', async () => {
    const account = await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: 'Baren' } })
    const { default: EditLedgerAccountDetailsForm } = await loadingDetails
    page = await mountedInFakeDocument(
        <EditLedgerAccountDetailsForm ledgerAccount={{ ...account, groupIds: [], ownership }} popUpKey="details" />
    )

    await page.typeIn(page.all('INPUT')[0], '')
    await page.press('Lagre')
    const storedName = async () => (await prisma.ledgerAccount.findUniqueOrThrow({ where: { id: account.id } })).name
    await until(async () => await storedName() !== 'Baren')

    expect(await storedName()).toBeNull()
})

/** Waits for what the server is asked to do, which the browser is not told of at once. */
async function until(isDone: () => boolean | Promise<boolean>) {
    for (let turn = 0; turn < 100 && !await isDone(); turn++) {
        await act(() => new Promise(resolve => setTimeout(resolve, 20)))
    }
}

function offered() {
    return page.all('OPTION').map(textOf)
}

async function eventWithPayment() {
    const hour = 60 * 60 * 1000
    const eventStart = new Date(Date.now() + 48 * hour)
    const { id } = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name: 'Betalt fest',
            location: 'EL5',
            eventStart,
            eventEnd: new Date(eventStart.getTime() + hour),
            takesRegistration: true,
            places: 10,
            registrationStart: new Date(),
            registrationEnd: eventStart,
            takesPayment: true,
            price: 100,
            paymentStart: new Date(),
            paymentEnd: eventStart,
            visibilityAdminRequirements: await createAdministrators('unnamed-accounts'),
        },
    })
    return id
}

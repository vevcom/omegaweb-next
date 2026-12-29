import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { DomainContext } from '@/lib/sites/context'
import { afterEach, expect, jest, test } from '@jest/globals'
import type { ExpandedLedgerTransaction } from '@/services/ledger/transactions/types'

// The session, the router and the domain are read from providers a page has. The row is imported after the mocks.
const mockSession = { loading: false, session: Session.empty() }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/admin/accounts/1/transactions')
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = Promise.all([
    import('@/components/Ledger/Transactions/LedgerTransactionRow'),
    import('@/contexts/PopUp'),
])

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

afterEach(() => page.unmount())

test('each transaction has a button of its own, which has the focus as a press on its row opens the details', async () => {
    const [{ default: LedgerTransactionRow }, { default: PopUpProvider }] = await loading
    page = await mountedInFakeDocument(<PopUpProvider>
        <table>
            <tbody>
                {[transactionOf(1, 'Kaffe'), transactionOf(2, null)].map(transaction => (
                    <LedgerTransactionRow key={transaction.id} transaction={transaction} accountId={1} />
                ))}
            </tbody>
        </table>
    </PopUpProvider>)
    const opening = page.all('BUTTON')
    expect(opening.map(button => propsOf(button)['aria-haspopup'])).toEqual(['dialog', 'dialog'])
    expect(page.text()).not.toContain('Beskrivelse')

    const focus = jest.fn()
    Object.assign(opening[0], { focus })
    await page.press(String(propsOf(opening[0])['aria-label']))
    expect(focus).toHaveBeenCalledTimes(1)
    expect(page.all('DIALOG')).toHaveLength(1)
    expect(page.text()).toContain('BeskrivelseKaffe')
})

function transactionOf(id: number, description: string | null): ExpandedLedgerTransaction {
    const createdAt = new Date(Date.UTC(2026, 10, id, 12))
    return {
        id,
        purpose: 'SHOP_PURCHASE',
        state: 'SUCCEEDED',
        reason: null,
        description,
        paymentId: null,
        eventRegistrationId: null,
        bookingId: null,
        purchaseId: null,
        completionHookRequestedAt: null,
        completionHookRanAt: null,
        createdAt,
        updatedAt: createdAt,
        ledgerEntries: [{ id, funds: -1000, fees: 0, ledgerAccountId: 1, ledgerTransactionId: id }],
        payment: null,
        booking: null,
        eventRegistration: null,
        purchase: null,
    }
}

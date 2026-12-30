import 'tests/askedInPlace'
import { testSession } from 'tests/utils'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'

const mockSession: AnySession = testSession({ permissions: ['LEDGER_ADMIN'] })

// What a page's providers give is given by mocks. The list is imported after the mocks, since an import at the top is
// run before them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: () => undefined, push: () => undefined }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
const loading = import('@/components/Ledger/Accounts/PaymentMethodList')

test('the button of a saved card asks before the card is taken away', async () => {
    const { default: PaymentMethodList } = await loading
    const markup = renderToStaticMarkup(<PaymentMethodList
        userId={1}
        paymentMethods={[{
            id: 'saved',
            type: 'card',
            card: { brand: 'visa', last4: '4242', exp_month: 1, exp_year: 2030 },
        }]}
    />)

    expect(markup).toMatch(/<button[^>]*type="submit"/)
    expect(markup).toContain('<q>Er du sikker på at du vil slette kortet VISA 4242? '
        + 'Det må legges inn på nytt for å lagres igjen.</q>')
})

test('the button of each saved card and its question say which card is taken away', async () => {
    const { default: PaymentMethodList } = await loading
    const markup = renderToStaticMarkup(<PaymentMethodList
        userId={1}
        paymentMethods={[
            { id: 'one', type: 'card', card: { brand: 'visa', last4: '4242', exp_month: 1, exp_year: 2030 } },
            { id: 'other', type: 'card', card: { brand: 'mastercard', last4: '4444', exp_month: 2, exp_year: 2031 } },
        ]}
    />)

    for (const card of ['kortet VISA 4242', 'kortet MASTERCARD 4444']) {
        expect(markup).toMatch(new RegExp(`<button[^>]*aria-label="Slett ${card}"`))
        expect(markup).toContain(`<q>Er du sikker på at du vil slette ${card}?`)
    }
})

import { testSession } from 'tests/utils'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'

const mockSession: AnySession = testSession({ permissions: ['LEDGER_ADMIN'] })

// What a page's providers give is given by mocks, and what asks before a submit is its question and its button. The
// list is imported after the mocks, since an import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: () => undefined, push: () => undefined }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../src/app/_components/UI/ConfirmedSubmit', () => ({
    __esModule: true,
    default: ({ text, askingButton }: { text?: string, askingButton: (props: object) => ReactNode }) => <>
        {askingButton({ type: 'button' })}
        <q>{text}</q>
    </>,
}))
const loading = import('@/components/Ledger/Accounts/PaymentMethodList')

test('the cross of a saved card asks before the card is taken away', async () => {
    const { default: PaymentMethodList } = await loading
    const markup = renderToStaticMarkup(<PaymentMethodList
        userId={1}
        paymentMethods={[{
            id: 'saved',
            type: 'card',
            card: { brand: 'visa', last4: '4242', exp_month: 1, exp_year: 2030 },
        }]}
    />)

    expect(markup).toMatch(/<button[^>]*type="button"/)
    expect(markup).toContain('<q>Er du sikker på at du vil fjerne dette kortet? '
        + 'Det må legges inn på nytt for å lagres igjen.</q>')
})

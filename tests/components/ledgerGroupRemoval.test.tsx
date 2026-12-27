import { testSession } from 'tests/utils'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'
import type { ExpandedGroup } from '@/services/groups/types'

const group: ExpandedGroup = {
    id: 2,
    groupType: 'COMMITTEE',
    order: 105,
    pensioned: false,
    firstOrder: 100,
    name: 'Vevkom',
    members: 3,
}
const mockSession: AnySession = testSession({ permissions: ['LEDGER_USE', 'LEDGER_ADMIN'] })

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
const loading = import('@/components/Ledger/Accounts/LedgerAccountGroupList')

test('the cross of a group asks before the group is taken off the account', async () => {
    const { default: LedgerAccountGroupList } = await loading
    const markup = renderToStaticMarkup(<LedgerAccountGroupList
        ledgerAccountId={1}
        ownership={{ userId: null, groupIds: [2] }}
        groups={[group]}
    />)

    expect(markup).toMatch(/<button[^>]*aria-label="Fjern Vevkom"[^>]*type="button"/)
    expect(markup).toContain('<q>Er du sikker på at du vil fjerne Vevkom fra kontoen? '
        + 'Medlemmene mister tilgangen gruppen gir dem til kontoen.</q>')
})

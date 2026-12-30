import 'tests/askedInPlace'
import { testSession } from 'tests/utils'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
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
const loading = import('@/components/Ledger/Accounts/LedgerAccountGroupList')

test('the button of a group asks before the group is taken off the account', async () => {
    const { default: LedgerAccountGroupList } = await loading
    const markup = renderToStaticMarkup(<LedgerAccountGroupList
        ledgerAccountId={1}
        ownership={{ userId: null, groupIds: [2] }}
        groups={[group]}
        canRemove
    />)

    expect(markup).toMatch(/<button[^>]*aria-label="Fjern Vevkom fra kontoen"[^>]*type="submit"/)
    expect(markup).toContain('<q>Er du sikker på at du vil fjerne Vevkom fra kontoen? '
        + 'Medlemmene mister tilgangen gruppen gir dem til kontoen.</q>')
})

test('one who may not take a group off the account has no column for it', async () => {
    const { default: LedgerAccountGroupList } = await loading
    const markup = renderToStaticMarkup(<LedgerAccountGroupList
        ledgerAccountId={1}
        ownership={{ userId: null, groupIds: [2] }}
        groups={[group]}
        canRemove={false}
    />)

    expect(markup.match(/<th>[^<]*/g)).toEqual(['<th>Gruppe'])
    expect(markup).toContain('Vevkom')
    expect(markup).not.toContain('<button')
})

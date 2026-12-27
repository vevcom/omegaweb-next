import { testSession } from 'tests/utils'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { groupMembersAuthorizerData } from '@/components/Group/groupMembersAuthorizerData'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'

const mockSession: AnySession = testSession({
    memberships: [{ groupId: 1, order: 105, active: true, admin: true }],
})

// What a page's providers give is given by mocks, what asks before a submit is its question and its button, and the
// pop-ups that add members, which this does not hold, render nothing. What renders the members is imported after the
// mocks, since an import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: () => undefined, push: () => undefined }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({ __esModule: true, default: () => null }))
jest.mock('../../src/app/_components/UI/ConfirmedSubmit', () => ({
    __esModule: true,
    default: ({ text, askingButton }: { text?: string, askingButton: (props: object) => ReactNode }) => <>
        {askingButton({ type: 'button' })}
        <q>{text}</q>
    </>,
}))
const loading = Promise.all([
    import('@/components/Group/ManageGroupMembers'),
    import('@/capabilities/groups/committees/clientCapabilities'),
])

test('taking the admin from a member asks first, and making one an admin does not', async () => {
    const [{ ManageGroupMembers }, { committeeClientCapabilities }] = await loading
    const markup = renderToStaticMarkup(<ManageGroupMembers
        capabilities={ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'members'), {
            authorizerData: groupMembersAuthorizerData({ groupId: 1, pensioned: false }),
        })}
        groupId={1}
        groupOrder={105}
        orders={[{
            order: 105,
            members: [
                { userId: 11, name: 'Anne Admin', title: 'Leder', admin: true, active: true },
                { userId: 12, name: 'Mona Medlem', title: 'Medlem', admin: false, active: true },
            ],
        }]}
    />)

    expect(markup).toMatch(/<button[^>]*type="button"[^>]*>Fjern admin</)
    expect(markup).toContain('<q>Fjerne Anne Admin som administrator av gruppen i orden 105?</q>')
    expect(markup).toMatch(/<button[^>]*type="submit"[^>]*>Gjør til admin</)
})

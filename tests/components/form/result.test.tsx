import { Session } from '@/auth/session/Session'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

const mockSignedOut = { loading: false, session: Session.empty() }

// The session and the router are read from providers a page has, so a form here is given them by mocks. What
// renders a form is imported after them, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
const loadingFixtures = import('./resultFixtures')
let fixtures: Awaited<typeof loadingFixtures>

beforeAll(async () => {
    fixtures = await loadingFixtures
})

describe('what a submitter\'s action gave, shown by its result', () => {
    test('gives undefined inside its form before any submit', () => {
        const { CreateSubmitter, ResultReader } = fixtures
        const rendered = renderToStaticMarkup(
            <CreateSubmitter>
                <ResultReader />
            </CreateSubmitter>
        )
        expect(rendered).toContain('nothing yet')
    })

    test('throws outside its form', () => {
        const { ResultReader } = fixtures
        expect(() => renderToStaticMarkup(<ResultReader />)).toThrow('is read outside that form')
    })

    test('throws under another submitter\'s form', () => {
        const { RenameSubmitter, ResultReader } = fixtures
        expect(() => renderToStaticMarkup(
            <RenameSubmitter>
                <ResultReader />
            </RenameSubmitter>
        )).toThrow('is read outside that form')
    })
})

test('the hook, kept for the sign-in after a chosen password, reads the same: nothing before any submit', () => {
    const { CreateSubmitter, HookReader } = fixtures
    const rendered = renderToStaticMarkup(
        <CreateSubmitter>
            <HookReader />
        </CreateSubmitter>
    )
    expect(rendered).toContain('nothing yet')
})

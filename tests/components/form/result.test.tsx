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
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
const loading = Promise.all([import('./resultFixtures'), import('@/components/Form/Declared/Form')])
let fixtures: Awaited<typeof loading>[0]
let Form: Awaited<typeof loading>[1]['Form']

beforeAll(async () => {
    const [loadedFixtures, loadedForm] = await loading
    fixtures = loadedFixtures
    Form = loadedForm.Form
})

describe('what a submitter\'s action gave, shown by its result', () => {
    test('gives undefined inside its form before any submit', () => {
        expect(renderToStaticMarkup(<Form.Form submitter={fixtures.CreateSubmitter} />)).toContain('nothing yet')
    })

    test('throws outside its form, where only a member handed out of its body can stand', () => {
        const { ResultReader } = fixtures
        const { Result } = createMembers()
        expect(() => renderToStaticMarkup(<ResultReader Result={Result} />)).toThrow('is read outside that form')
    })

    test('throws under another submitter\'s form', () => {
        const { RenameSubmitter, ResultReader } = fixtures
        const { Result } = createMembers()
        expect(() => renderToStaticMarkup(
            <Form.Form submitter={RenameSubmitter} props={{ inside: <ResultReader Result={Result} /> }} />
        )).toThrow('is read outside that form')
    })
})

function createMembers() {
    const { members } = fixtures.handedOut
    if (!members) throw new Error('The create form\'s body has not run.')
    return members
}

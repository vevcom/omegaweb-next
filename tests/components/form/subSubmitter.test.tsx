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
const loadingFixtures = import('./subSubmitterFixtures')
let fixtures: Awaited<typeof loadingFixtures>

beforeAll(async () => {
    fixtures = await loadingFixtures
})

describe('a sub-submitter', () => {
    test('is the sub-service\'s form, submitted for by the owner\'s submitter around it', () => {
        const { NoteEditor, OwnerNoteSubmitter } = fixtures
        const rendered = renderToStaticMarkup(
            <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed: true }}>
                <NoteEditor />
            </OwnerNoteSubmitter>
        )
        expect(rendered).toContain('value="Hei"')
        expect(rendered).toContain('Lagre notat')
    })

    test('throws without a submitter of its own above it, also under another sub-submitter\'s', () => {
        const { NoteEditor, OwnerTagSubmitter } = fixtures
        const message = 'The sub-submitter of subSubmitterTestNote.update has no submitter of an owner above it'
        expect(() => renderToStaticMarkup(<NoteEditor />)).toThrow(message)
        expect(() => renderToStaticMarkup(<OwnerTagSubmitter><NoteEditor /></OwnerTagSubmitter>)).toThrow(message)
        const remedyInPopUp = 'place the owner\'s submitter inside the pop-up\'s content'
        expect(() => renderToStaticMarkup(<NoteEditor />)).toThrow(remedyInPopUp)
    })

    test('under two submitters of its own takes the nearest', () => {
        const { NoteEditor, OwnerNoteSubmitter } = fixtures
        const nested = (outer: boolean, inner: boolean) => renderToStaticMarkup(
            <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed: outer }}>
                <OwnerNoteSubmitter implementationParams={{ ownerId: 2 }} authorizerData={{ allowed: inner }}>
                    <NoteEditor />
                </OwnerNoteSubmitter>
            </OwnerNoteSubmitter>
        )
        expect(nested(false, true)).toContain('<form')
        expect(nested(true, false)).toBe('')
    })
})

import { Session } from '@/auth/session/Session'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }

// The session and the router are read from providers a page has, so a form here is given them by mocks. What
// renders a form is imported after them, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
const loadingFixtures = import('./subSubmitterFixtures')
const loadingSubmitter = import('@/components/Form/Declared/Submitter')
let fixtures: Awaited<typeof loadingFixtures>
let submitter: Awaited<typeof loadingSubmitter>

beforeAll(async () => {
    fixtures = await loadingFixtures
    submitter = await loadingSubmitter
})

// React makes a component anew when the key it is rendered under changes, and keeps it while the key stays.
describe('a form is made anew when what it submits for changes', () => {
    test('a submitter, by its params and its implementation params, compared by value', () => {
        const { OwnNoteSubmitter } = fixtures
        const keyFor = (noteId: number, ownerId: number) => keyOf(() => OwnNoteSubmitter({
            params: { noteId },
            implementationParams: { ownerId },
            authorizerData: { allowed: true },
        }))

        expect(keyFor(1, 1)).toBe(keyFor(1, 1))
        expect(keyFor(2, 1)).not.toBe(keyFor(1, 1))
        expect(keyFor(1, 2)).not.toBe(keyFor(1, 1))
    })

    test('a sub-submitter by its params, and everything under an owner\'s submitter by its implementation params', () => {
        const { NoteSubSubmitter, OwnerNoteSubmitter } = fixtures
        const subKeyFor = (noteId: number) => keyOf(() => NoteSubSubmitter({ params: { noteId } }), children => (
            <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed: true }}>
                {children}
            </OwnerNoteSubmitter>
        ))
        const ownerKeyFor = (ownerId: number) => keyOf(() => OwnerNoteSubmitter({
            implementationParams: { ownerId },
            authorizerData: { allowed: true },
        }))

        expect(subKeyFor(1)).toBe(subKeyFor(1))
        expect(subKeyFor(2)).not.toBe(subKeyFor(1))
        expect(ownerKeyFor(1)).toBe(ownerKeyFor(1))
        expect(ownerKeyFor(2)).not.toBe(ownerKeyFor(1))
    })

    test('the same params written with their keys in another order keep the form', () => {
        const { targetKeyOf } = submitter
        const params = { id: 1, parent: { groupId: 2, order: 3 } }
        const reordered = { parent: { order: 3, groupId: 2 }, id: 1 }

        expect(targetKeyOf([reordered, undefined])).toBe(targetKeyOf([params, undefined]))
        expect(targetKeyOf([{ ...reordered, id: 2 }, undefined])).not.toBe(targetKeyOf([params, undefined]))
    })
})

/** The key of the element a form component gives, rendered where `around` places it. */
function keyOf(render: () => ReactNode, around: (children: ReactNode) => ReactNode = children => children) {
    let key: string | null = null
    renderToStaticMarkup(around(<Probe />))
    return key

    function Probe() {
        const element = render()
        key = isValidElement(element) ? element.key : null
        return null
    }
}

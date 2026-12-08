import { Session } from '@/auth/session/Session'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'

const mockSignedOut = { loading: false, session: Session.empty() }

// The session and the router are read from providers a page has, so what makes a form is given them by mocks, and
// imported after them, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
const loadingSubmitter = import('@/components/Form/Declared/Submitter')
let submitter: Awaited<typeof loadingSubmitter>

beforeAll(async () => {
    submitter = await loadingSubmitter
})

// A form is rendered under the key of what it submits for, so React makes it anew when that changes.
describe('the key a form is made anew by', () => {
    test('is the same for the same params written with their keys in another order', () => {
        const { targetKeyOf } = submitter
        const params = { id: 1, parent: { groupId: 2, order: 3 } }
        const reordered = { parent: { order: 3, groupId: 2 }, id: 1 }

        expect(targetKeyOf([reordered, undefined])).toBe(targetKeyOf([params, undefined]))
        expect(targetKeyOf([{ ...reordered, id: 2 }, undefined])).not.toBe(targetKeyOf([params, undefined]))
    })
})

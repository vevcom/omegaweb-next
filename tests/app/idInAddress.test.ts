import './requestHeaders'
import logger from '@/lib/logger'
import { testSession } from 'tests/utils'
import { expect, jest, test } from '@jest/globals'

// Imported after the mock, since an import at the top is run before it.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(testSession({ permissions: ['FRONTPAGE_ADMIN'] })) },
}))
const loading = import('@/app/(omegaweb)/admin/promo/[id]/page')

test.each([
    ['of no row', '2147483647'],
    ['larger than any id', '2147483648'],
    ['larger than a number holds exactly', '99999999999999999999'],
])('a page is not found at an id %s, and no error is logged', async (_, id) => {
    const { default: page } = await loading
    const error = jest.spyOn(logger, 'error')

    await expect(page({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) }))
        .rejects.toHaveProperty('digest', expect.stringContaining('404'))
    expect(error).not.toHaveBeenCalled()
})

import { jest } from '@jest/globals'

export const requestPath = '/users/harambe/account'

/** The browser of the request, with what its language cookie holds, which a test may set. */
export const mockBrowser: { language?: string } = {}

/**
 * Next fills the headers of a request only for one it serves itself, and the redirect to the login
 * reads the page it is on from them. A test imports this before what it tests, since the mock must
 * be in place when the code under test is loaded.
 */
jest.mock('next/headers', () => ({
    headers: () => Promise.resolve(new Headers({
        host: 'omega.ntnu.no',
        'x-current-path': requestPath,
        'accept-language': 'nn, en;q=0.9',
    })),
    cookies: () => Promise.resolve({
        getAll: () => [],
        get: (name: string) => (name === 'language' && mockBrowser.language ? { value: mockBrowser.language } : undefined),
    }),
}))

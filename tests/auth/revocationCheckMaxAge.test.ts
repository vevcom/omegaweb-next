import * as actualConstants from '@/auth/nextAuth/constants'
import { prisma } from '@/prisma-pn-client-instance'
import { withPrismaLog } from 'tests/utils'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import type * as SessionTokenModule from '@/auth/nextAuth/sessionToken'
import type { JWT } from 'next-auth/jwt'

const mockMaxAge = { current: 0 }
const mockActualConstants = actualConstants
const mockPrisma = prisma

// The setup of the tests has loaded the module of the token already, with the constant as it is. It is loaded again
// here with one the tests set, and the database client the tests have.
jest.mock('../../src/auth/nextAuth/constants', () => ({
    ...mockActualConstants,
    get revocationCheckMaxAge() {
        return mockMaxAge.current
    },
}))
jest.mock('../../src/prisma/client', () => ({ prisma: mockPrisma }))

let standingSessionToken: typeof SessionTokenModule.standingSessionToken
let sessionTokenOf: typeof SessionTokenModule.sessionTokenOf

beforeAll(() => jest.isolateModulesAsync(async () => {
    ({ standingSessionToken, sessionTokenOf } = await import('@/auth/nextAuth/sessionToken'))
}))

const MINUTE = 60 * 1000

let userId: number

beforeAll(async () => {
    const user = await prisma.user.create({
        data: {
            username: 'tillit',
            email: 'tillit@example.com',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            credentials: { create: { passwordHash: 'x' } },
        },
    })
    userId = user.id
})

/** The token a request with the one given is read by, and how many statements that took. */
async function requestWith(token: JWT) {
    const { result, log } = await withPrismaLog(() => standingSessionToken(token))
    return { token: result, statements: log.length }
}

const end = (sid: string) => prisma.loginSession.update({ where: { id: sid }, data: { endedAt: new Date() } })

describe('how long a token is trusted', () => {
    test('at 0 its login session is read at each request, in one statement', async () => {
        mockMaxAge.current = 0
        const token = await sessionTokenOf(userId, 'credentials')
        expect(await requestWith(token)).toMatchObject({ token: { sid: token.sid }, statements: 1 })

        await end(token.sid)
        expect((await requestWith(token)).token).toBeNull()
        // A clock that is ahead gives no trust either.
        expect((await requestWith({ ...token, checkedAt: Date.now() + MINUTE })).token).toBeNull()
    })

    test('above 0 a token read more recently than that reads nothing, and an older one is read again', async () => {
        mockMaxAge.current = MINUTE
        const token = await sessionTokenOf(userId, 'credentials')
        const older = { ...token, checkedAt: Date.now() - 2 * MINUTE }
        expect(await requestWith(token)).toMatchObject({ token: { checkedAt: token.checkedAt }, statements: 0 })

        const checkedAgain = await requestWith(older)
        expect(checkedAgain.statements).toBe(1)
        expect(checkedAgain.token?.checkedAt).toBeGreaterThanOrEqual(token.checkedAt)

        await end(token.sid)
        expect(await requestWith(token)).toMatchObject({ token: { sid: token.sid }, statements: 0 })
        expect((await requestWith(older)).token).toBeNull()
    })

    test('above 0 the permissions are still read again after five minutes', async () => {
        mockMaxAge.current = 60 * MINUTE
        const token = await sessionTokenOf(userId, 'credentials')
        const old = { ...token, permissionsReadAt: Date.now() - 6 * MINUTE }
        expect((await requestWith(old)).token?.permissionsReadAt).toBeGreaterThanOrEqual(token.permissionsReadAt)
    })
})

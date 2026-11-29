import { prisma as globalPrisma } from '@/prisma/client'
import { defineOperation, withServiceContext } from '@/services/serviceOperation'
import { Session } from '@/auth/session/Session'
import { Require } from '@/auth/authorizer/Require'
import { withPrismaLog } from 'tests/utils'
import { describe, test, expect, jest } from '@jest/globals'
import type { ServiceOperationContext } from '@/services/serviceOperation'

// The session is no body's, so the log of the statement it sends says which it runs with.
const returnContextInfo = defineOperation({
    authorizer: () => Require.nothing(),
    read: true,
    operation: async ({ prisma }) => {
        await prisma.user.count()
        return { inTransaction: '$transaction' in prisma }
    }
})

const callReturnContextInfo = defineOperation({
    authorizer: () => Require.nothing(),
    read: true,
    operation: async () => returnContextInfo({})
})

describe('context', () => {
    const apiKeySession = Session.fromJsObject({
        apiKeyId: 0,
        user: null,
        memberships: [],
        permissions: [],
    })
    const emptySession = Session.empty()

    const contexts: Omit<ServiceOperationContext, 'cache'>[] = [
        { session: emptySession, prisma: globalPrisma, bypassAuth: false },
        { session: apiKeySession, prisma: globalPrisma, bypassAuth: false },
        { session: emptySession, prisma: globalPrisma, bypassAuth: true },
    ]

    test.each(contexts)('should work', async (context) => {
        for (const func of [returnContextInfo, callReturnContextInfo]) {
            const { result, log } = await withPrismaLog(() => func(context))
            expect(result).toMatchObject({ inTransaction: '$transaction' in context.prisma })
            expect(log).toContainEqual(expect.objectContaining({ apiKey: context.session?.apiKeyId }))
        }
    })

    test('is one for the process, so the log of the one client knows who asks in either runtime', async () => {
        jest.resetModules()
        const copy = await import('@/services/serviceOperation')
        expect(copy.withServiceContext).not.toBe(withServiceContext)

        const { log } = await withPrismaLog(() => (
            copy.withServiceContext({ session: apiKeySession }, 'NONE', async () => await globalPrisma.user.count())
        ))

        expect(log).toContainEqual(expect.objectContaining({ apiKey: apiKeySession.apiKeyId }))
    })
})

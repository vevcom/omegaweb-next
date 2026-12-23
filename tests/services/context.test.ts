import { prisma as globalPrisma } from '@/prisma/client'
import { defineOperation } from '@/services/serviceOperation'
import { defineContract } from '@/services/serviceContract'
import { Session } from '@/auth/session/Session'
import { Require } from '@/auth/authorizer/Require'
import { withPrismaLog } from 'tests/utils'
import { describe, test, expect } from '@jest/globals'
import type { ServiceOperationContext } from '@/services/serviceOperation'

// The session is no body's, so the log of the statement it sends says which it runs with.
const contextContract = defineContract('contextTest', {
    returnContextInfo: { authorizer: Require.nothing() },
    callReturnContextInfo: { authorizer: Require.nothing() },
})

const returnContextInfo = defineOperation(contextContract.returnContextInfo, {
    read: true,
    operation: async ({ prisma }) => {
        await prisma.user.count()
        return { inTransaction: '$transaction' in prisma }
    }
})

const callReturnContextInfo = defineOperation(contextContract.callReturnContextInfo, {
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

    const contexts: ServiceOperationContext[] = [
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
})

import '@ow-server-only'
import { loginSessionContract, loginSessionInternalContract } from './contract'
import { loginSessionExtendedEvery, loginSessionLifetime } from './constants'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { userPartitions } from '@/services/users/constants'
import { randomBytes } from 'node:crypto'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { JWT } from 'next-auth/jwt'

/**
 * What must hold of the owner for a login of each kind to stand: they are let in, and still have what they
 * signed in with.
 */
const ownerMayHaveIt = {
    credentials: { user: { ...userPartitions.unarchived, credentials: { isNot: null } } },
    feide: { user: { ...userPartitions.unarchived, feideAccount: { isNot: null } } },
    'company-credentials': { companyUser: { active: true, credentials: { isNot: null } } },
} as const satisfies Record<JWT['provider'], Prisma.LoginSessionWhereInput>

export const loginSessionOperations = {
    /** Ends a login session, and with it the session on every site it was handed on to. */
    end: defineOperation(loginSessionContract.end, {
        read: false,
        authorizerData: ({ params }) => params,
        operation: async ({ prisma, params: { sid } }) => {
            // It may be ended already, or gone.
            await prisma.loginSession.updateMany({ where: { id: sid, endedAt: null }, data: { endedAt: new Date() } })
        },
    }),

    internal: {
        start: defineSubOperation(loginSessionInternalContract.start, {
            read: false,
            operation: async ({ prisma, data: owner }) => {
                const { id: sid, contentRevision } = await prisma.loginSession.create({
                    data: {
                        ...owner,
                        id: randomBytes(16).toString('base64url'),
                        expiresAt: new Date(Date.now() + loginSessionLifetime),
                    },
                    select: { id: true, contentRevision: true },
                })
                return { sid, contentRevision }
            },
        }),

        /** Whose a login session is: the id of the user or of the company user, and null for the other. */
        readOwner: defineSubOperation(loginSessionInternalContract.readOwner, {
            read: true,
            operation: ({ prisma, params: { sid } }) => prisma.loginSession.findUniqueOrThrow({
                where: { id: sid },
                select: { userId: true, companyUserId: true },
            }),
        }),

        /**
         * The login session a token names as it is now, or null when the token is no longer good: it has ended,
         * has run out or is gone, or its owner may no longer have it. The one read each request makes of its session.
         * It is no read to the caches, since it moves the end of a login session that is used.
         */
        check: defineSubOperation(loginSessionInternalContract.check, {
            read: false,
            operation: async ({ prisma, params: { sid, provider } }) => {
                const now = Date.now()
                const loginSession = await prisma.loginSession.findUnique({
                    where: { id: sid, endedAt: null, expiresAt: { gt: new Date(now) }, ...ownerMayHaveIt[provider] },
                    select: { contentRevision: true, expiresAt: true },
                })
                if (!loginSession) return null

                const { contentRevision, expiresAt } = loginSession
                const extendedTo = now + loginSessionLifetime
                if (extendedTo - expiresAt.getTime() >= loginSessionExtendedEvery) {
                    // By the end that was read, so of the requests that come at once one writes.
                    await prisma.loginSession.updateMany({
                        where: { id: sid, expiresAt },
                        data: { expiresAt: new Date(extendedTo) },
                    })
                }
                return { sid, contentRevision }
            },
        }),
    },
} as const

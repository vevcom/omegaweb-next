import '@ow-server-only'
import { loginSessionContract, loginSessionInternalContract } from './contract'
import { loginSessionExtendedEvery, loginSessionLifetime } from './constants'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { and } from '@prisma/orm-postgres/orm-client'
import { randomBytes } from 'node:crypto'
import type { Contract } from '@/prisma8-generated/contract.d'
import type { FieldsOf } from '@/prisma/types'
import type { Condition } from '@prisma/orm-postgres/orm-client'
import type { JWT } from 'next-auth/jwt'

/**
 * What must hold of the owner for a login of each kind to stand: they are let in, and still have what they
 * signed in with.
 */
const ownerMayHaveIt = {
    credentials: ({ user }) => user.some(({ archived, credentials }) => and(archived.eq(false), credentials.some())),
    feide: ({ user }) => user.some(({ archived, feideAccount }) => and(archived.eq(false), feideAccount.some())),
    'company-credentials': ({ companyUser }) => companyUser.some(
        ({ active, credentials }) => and(active.eq(true), credentials.some())
    ),
} satisfies Record<JWT['provider'], (loginSession: FieldsOf<'LoginSession'>) => Condition<Contract>>

export const loginSessionOperations = {
    /** Ends a login session, and with it the session on every site it was handed on to. */
    end: defineOperation(loginSessionContract.end, {
        read: false,
        authorizerData: ({ params }) => params,
        operation: async ({ prisma, params: { sid } }) => {
            // It may be ended already, or gone.
            await prisma8Of(prisma).orm.public.LoginSession
                .where({ id: sid, endedAt: null })
                .updateAndCount({ endedAt: new Date() })
        },
    }),

    internal: {
        start: defineSubOperation(loginSessionInternalContract.start, {
            read: false,
            operation: async ({ prisma, data: owner }) => {
                const { id: sid, contentRevision } = await prisma8Of(prisma).orm.public.LoginSession
                    .select('id', 'contentRevision')
                    .create({
                        ...owner,
                        id: randomBytes(16).toString('base64url'),
                        expiresAt: new Date(Date.now() + loginSessionLifetime),
                    })
                return { sid, contentRevision }
            },
        }),

        /** Whose a login session is: the id of the user or of the company user, and null for the other. */
        readOwner: defineSubOperation(loginSessionInternalContract.readOwner, {
            read: true,
            operation: async ({ prisma, params: { sid } }) => await prisma8Of(prisma).orm.public.LoginSession
                .whereUnique({ id: sid })
                .select('userId', 'companyUserId')
                .firstOrThrow(),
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
                const { LoginSession } = prisma8Of(prisma).orm.public
                const loginSession = await LoginSession
                    .whereUnique({ id: sid })
                    .where({ endedAt: null })
                    .where(({ expiresAt }) => expiresAt.gt(new Date(now)))
                    .where(ownerMayHaveIt[provider])
                    .select('contentRevision', 'expiresAt')
                    .first()
                if (!loginSession) return null

                const { contentRevision, expiresAt } = loginSession
                const extendedTo = now + loginSessionLifetime
                if (extendedTo - expiresAt.getTime() >= loginSessionExtendedEvery) {
                    // By the end that was read, so of the requests that come at once one writes.
                    await LoginSession.where({ id: sid, expiresAt }).updateAndCount({ expiresAt: new Date(extendedTo) })
                }
                return { sid, contentRevision }
            },
        }),
    },
} as const

import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { all } from '@prisma/orm-postgres/orm-client'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { Contract } from '@/prisma8-generated/contract.d'
import type { FieldsOf } from '@/prisma/types'
import type { ModelCallbackTools } from '@prisma/orm-postgres/orm-client'

/**
 * Marks what the session tokens of a user hold as stale, so each reads it anew at the next request. This must be done
 * after changing data that is held in the JWT. Call it on the transaction that makes the change, so a session can
 * never outlive the memberships or permissions it was issued for. A change made by updating the user row alone does it
 * in that update, with {@link staleLoginSessions}, or {@link staleSessions} in Prisma 8.
 */
export async function invalidateOneUserSessionData(prisma: Prisma.TransactionClient, userId: number): Promise<void> {
    await prisma8Of(prisma).orm.public.LoginSession.where({ userId }).updateAndCount(nextRevision)
}

/** As {@link invalidateOneUserSessionData}, for several users. */
export async function invalidateManyUserSessionData(prisma: Prisma.TransactionClient, userIds: number[]): Promise<void> {
    await prisma8Of(prisma).orm.public.LoginSession.where(({ userId }) => userId.in(userIds)).updateAndCount(nextRevision)
}

/** As {@link invalidateOneUserSessionData}, for every user and company user. Only use when strictly necessary. */
export async function invalidateAllUserSessionData(prisma: Prisma.TransactionClient): Promise<void> {
    await prisma8Of(prisma).orm.public.LoginSession.where(all()).updateAndCount(nextRevision)
}

/** As {@link invalidateOneUserSessionData}, for the company users of a company. */
export async function invalidateCompanySessionData(prisma: Prisma.TransactionClient, companyId: number): Promise<void> {
    await prisma8Of(prisma).orm.public.LoginSession
        .where(({ companyUser }) => companyUser.some({ companyId }))
        .updateAndCount(nextRevision)
}

/** What marks login sessions as stale, for an update of them: each is given the revision after the one it is at. */
function nextRevision(
    { contentRevision }: FieldsOf<'LoginSession'>,
    { fns }: ModelCallbackTools<Contract, 'LoginSession', 'public'>,
) {
    return { contentRevision: fns.raw`${contentRevision} + 1`.returns('pg/int4@1') }
}

/**
 * The `loginSessions` of an update of a user or a company user that changes what their session tokens hold: marks it
 * as stale in the update itself.
 */
export function staleSessions<Write>(sessions: { updateAll: (values: typeof nextRevision) => Write }): Write {
    return sessions.updateAll(nextRevision)
}

/** The `loginSessions` of an update of a user or a company user that ends every session they have. */
export function endedSessions<Write>(sessions: {
    where: (notEnded: { endedAt: null }) => { updateAll: (values: { endedAt: Date }) => Write },
}): Write {
    return sessions.where({ endedAt: null }).updateAll({ endedAt: new Date() })
}

/** As {@link staleSessions}, for Prisma 7. */
export const staleLoginSessions = { updateMany: { where: {}, data: { contentRevision: { increment: 1 } } } } as const

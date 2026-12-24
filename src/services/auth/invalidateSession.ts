import '@ow-server-only'
import type { Prisma } from '@/prisma-generated-pn-types'

const nextRevision = { contentRevision: { increment: 1 } } as const

/**
 * Marks what the session tokens of a user hold as stale, so each reads it anew at the next request. This must be done
 * after changing data that is held in the JWT. Call it on the transaction that makes the change, so a session can
 * never outlive the memberships or permissions it was issued for. A change made by updating the user row alone does it
 * in that update, with {@link staleLoginSessions}.
 */
export async function invalidateOneUserSessionData(prisma: Prisma.TransactionClient, userId: number): Promise<void> {
    await prisma.loginSession.updateMany({ where: { userId }, data: nextRevision })
}

/** As {@link invalidateOneUserSessionData}, for several users. */
export async function invalidateManyUserSessionData(prisma: Prisma.TransactionClient, userIds: number[]): Promise<void> {
    await prisma.loginSession.updateMany({ where: { userId: { in: userIds } }, data: nextRevision })
}

/** As {@link invalidateOneUserSessionData}, for every user and company user. Only use when strictly necessary. */
export async function invalidateAllUserSessionData(prisma: Prisma.TransactionClient): Promise<void> {
    await prisma.loginSession.updateMany({ data: nextRevision })
}

/** As {@link invalidateOneUserSessionData}, for the company users of a company. */
export async function invalidateCompanySessionData(prisma: Prisma.TransactionClient, companyId: number): Promise<void> {
    await prisma.loginSession.updateMany({ where: { companyUser: { companyId } }, data: nextRevision })
}

/**
 * The `loginSessions` of an update of a user or a company user that changes what their session tokens hold: marks it
 * as stale in the update itself.
 */
export const staleLoginSessions = { updateMany: { where: {}, data: nextRevision } } as const

/** The `loginSessions` of an update of a user or a company user that ends every session they have. */
export function endedLoginSessions() {
    return { updateMany: { where: { endedAt: null }, data: { endedAt: new Date() } } }
}

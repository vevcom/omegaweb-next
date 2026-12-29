import '@ow-server-only'
import { permissionsMaxAge, revocationCheckMaxAge } from './constants'
import { SharedCache } from '@/lib/sharedCache'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma } from '@/prisma-pn-client-instance'
import { loginSessionOperations } from '@/services/auth/loginSessions/operations'
import { userOperations } from '@/services/users/operations'
import { permissionOperations } from '@/services/permissions/operations'
import { groupOperations } from '@/services/groups/operations'
import { companyUserOfSessionFields } from '@/services/careers/companies/users/constants'
import type { JWT } from 'next-auth/jwt'

/** The login a session came from, which it carries so the checks on it can follow. */
export type LoginProvider = JWT['provider']

/** The logins of a user, as opposed to that of a company user. */
export type UserLoginProvider = Exclude<LoginProvider, 'company-credentials'>

/** What a token carries of the login session it is of. */
export type LoginSessionOfToken = Pick<JWT, 'sid' | 'contentRevision' | 'checkedAt'>

/**
 * The session token as it is good now, which every request with one is read by: null when its login session no longer
 * stands, and with what it holds read again when that was marked stale since, or is old. One whose login session was
 * read less than `revocationCheckMaxAge` ago is taken as it is.
 */
export async function standingSessionToken(token: JWT): Promise<JWT | null> {
    // A token from before the login sessions names none.
    if (!token.sid) return null

    const permissionsAreYoung = isYounger(token.permissionsReadAt, permissionsMaxAge)
    if (permissionsAreYoung && isYounger(token.checkedAt, revocationCheckMaxAge)) return token

    const loginSession = await checkedLoginSession(token)
    if (!loginSession) return null

    if (permissionsAreYoung && loginSession.contentRevision === token.contentRevision) {
        return { ...token, ...loginSession }
    }

    if (token.provider === 'company-credentials') {
        return token.companyUser && companySessionTokenOf(token.companyUser.id, loginSession)
    }
    return token.user && sessionTokenOf(token.user.id, token.provider, loginSession)
}

/** The login session `sid` names as it is now, null when it no longer stands. */
export async function checkedLoginSession(
    { sid, provider }: Pick<JWT, 'sid' | 'provider'>
): Promise<LoginSessionOfToken | null> {
    // Before the read, so a token never counts as checked after a change the read did not see.
    const checkedAt = Date.now()
    const loginSession = await loginSessionOperations.internal.check.internalCall({ params: { sid, provider } })
    return loginSession && { ...loginSession, checkedAt }
}

async function startedLoginSession(owner: { userId: number } | { companyUserId: number }): Promise<LoginSessionOfToken> {
    const checkedAt = Date.now()
    return { ...await loginSessionOperations.internal.start.internalCall({ data: owner }), checkedAt }
}

/** Whether a time is less than `maxAge` ago. One ahead of this server's clock is not. */
function isYounger(time: number, maxAge: number) {
    const age = Date.now() - time
    return age >= 0 && age < maxAge
}

/**
 * The session token of a user, as the jwt callback builds it at sign in and it is rebuilt when what it holds is
 * stale: the user, their permissions and memberships, and the login session it is of. The SSO callback builds the
 * same token for a site from a code the auth domain issued, so a session is the same whichever way it was started.
 *
 * @param loginSession - The login session, as read before this call, so that what is marked stale while the rest is
 * read is read again. Left out at sign in, when one is started.
 */
export async function sessionTokenOf(
    userId: number,
    provider: UserLoginProvider,
    loginSession?: LoginSessionOfToken,
): Promise<JWT> {
    const ofLoginSession = loginSession ?? await startedLoginSession({ userId })
    return {
        provider,
        ...ofLoginSession,
        permissionsReadAt: Date.now(),
        user: await userOperations.read.internalCall({ params: { id: userId } }),
        companyUser: null,
        permissions: await readForToken(() => (
            permissionOperations.readPermissionsOfUser.internalCall({ params: { userId } })
        )),
        memberships: await groupOperations.readMembershipsOfUserOfAllTypes.internalCall({ params: { userId } }),
    }
}

/**
 * The session token of a company user: the company user and the company they act for, and the
 * permissions every visitor has. A company user holds no permission of their own and is a member
 * of nothing, so what they may do beyond a visitor comes from the company conditions of `Require`.
 *
 * @param loginSession - As for {@link sessionTokenOf}.
 */
export async function companySessionTokenOf(companyUserId: number, loginSession?: LoginSessionOfToken): Promise<JWT> {
    const ofLoginSession = loginSession ?? await startedLoginSession({ companyUserId })
    return {
        provider: 'company-credentials',
        ...ofLoginSession,
        permissionsReadAt: Date.now(),
        user: null,
        companyUser: linked('CompanyUser', await prisma8Of(prisma).orm.public.CompanyUser
            .whereUnique({ id: companyUserId })
            .select(...companyUserOfSessionFields)
            .include('company', company => company.select('id', 'name'))
            .firstOrThrow()),
        permissions: await readForToken(() => permissionOperations.readDefaultPermissions.internalCall({})),
        memberships: [],
    }
}

/**
 * Asks no shared cache: its answer may be from before a write by another process, and the token, issued now, would
 * count as read after it.
 */
function readForToken<Answer>(read: () => Promise<Answer>) {
    return SharedCache.withNoneInForce(read)
}

import '@ow-server-only'
import { bearerTokenOf } from '@/api/bearerToken'
import { ServerSession } from '@/auth/session/ServerSession'
import { Session } from '@/auth/session/Session'
import type { SessionMaybeUser } from '@/auth/session/Session'

/** What the operations are told of the caller. */
export const callerOf = (request: Request, session: SessionMaybeUser) => ({
    key: givenKeyOf(request),
    hasUser: session.user !== null,
})

/**
 * The session of whoever gives no key. Reading it takes the database, so while that refuses connections they are a visitor.
 * A visitor's default permissions are in the database too, and are left out, since STATUS_ADMIN cannot be one of them.
 */
export async function statusSession(request: Request) {
    if (givenKeyOf(request) !== null) return Session.empty()
    const session = await ServerSession.nextAuthSession()
    return session ? ServerSession.fromNextAuthSession(session) : Session.empty()
}

/**
 * The key the caller gives, and null for none. A header that holds no key, as from a caller whose own is not set, is a wrong
 * key: taken for none, it would be answered with the open entries, as if nothing else were there.
 */
function givenKeyOf(request: Request) {
    return request.headers.has('authorization') ? bearerTokenOf(request) ?? '' : null
}

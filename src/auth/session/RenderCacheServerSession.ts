import '@ow-server-only'
import { readLanguageCookie } from './readLanguageCookie'
import { ServerSession } from './ServerSession'
import { Session, type AnySession, type UserGuaranteeOption } from './Session'
import { LocalCache, LocalCacheKey } from '@/lib/localCache'
import type { Session as NextAuthSession } from 'next-auth'

// What a page was let in by holds for all of its render, also when something in it writes.
const sessionKey = new LocalCacheKey<AnySession>({ outlivesWrites: true })
const nextAuthSessionKey = new LocalCacheKey<NextAuthSession | null>({ outlivesWrites: true })

/** The session as a render reads it: once, for all that ask in the render. */
export class RenderCacheServerSession<UserGuarantee extends UserGuaranteeOption> extends Session<UserGuarantee> {
    public static fromNextAuth(): Promise<AnySession> {
        return LocalCache.forRender().remember(sessionKey, async () => {
            const session = await ServerSession.fromNextAuthSession(await RenderCacheServerSession.nextAuthSession())
            return session.withCookieLanguage(await readLanguageCookie())
        })
    }

    /** NextAuth's own session, which {@link fromNextAuth} is built from, for the browser's session provider. */
    public static nextAuthSession(): Promise<NextAuthSession | null> {
        return LocalCache.forRender().remember(nextAuthSessionKey, () => ServerSession.nextAuthSession())
    }
}

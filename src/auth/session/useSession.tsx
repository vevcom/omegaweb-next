'use client'
import { Session } from './Session'
import { SessionProvider as NextAuthSessionProvider, useSession as useSessionNextAuth } from 'next-auth/react'
import { createContext, useContext } from 'react'
import type { AnySession, SessionMaybeUser } from './Session'
import type { Session as NextAuthSession } from 'next-auth'
import type { ReactNode } from 'react'

type UseSessionReturn = { loading: true } | { loading: false, session: AnySession }

const ServerSessionContext = createContext<SessionMaybeUser>(Session.empty().toJsObject())

/**
 * The session in the browser: NextAuth's, and the session the server read for the render, which
 * holds a visitor's default permissions.
 */
export function SessionProvider({ nextAuthSession, serverSession, children }: {
    nextAuthSession: NextAuthSession | null,
    serverSession: SessionMaybeUser,
    children: ReactNode,
}) {
    return (
        <NextAuthSessionProvider session={nextAuthSession}>
            <ServerSessionContext.Provider value={serverSession}>
                {children}
            </ServerSessionContext.Provider>
        </NextAuthSessionProvider>
    )
}

export function useSession(): UseSessionReturn {
    const serverSession = useContext(ServerSessionContext)
    const { data: session, status: nextAuthStatus } = useSessionNextAuth()
    switch (nextAuthStatus) {
        case 'loading':
            return { loading: true }
        case 'authenticated':
            return { loading: false, session: Session.fromToken(session) }
        default:
            return { loading: false, session: Session.fromDefaultPermissions(defaultPermissionsOf(serverSession)) }
    }
}

/**
 * The server's session is a visitor's, unless NextAuth has signed out in the browser since the
 * render, and then the default permissions are not known until the page is loaded again or refreshed.
 */
function defaultPermissionsOf(serverSession: SessionMaybeUser) {
    return serverSession.user || serverSession.companyUser ? [] : serverSession.permissions
}

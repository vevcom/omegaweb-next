import type { ServerPageSession } from '@/app/ServerPage'

/** Whose page an address under `/users` is, where `me` is the user of the session. It is null for `me` without a user. */
export function usernameOf(param: string, session: ServerPageSession): string | null {
    return param === 'me' ? session.user?.username ?? null : param
}

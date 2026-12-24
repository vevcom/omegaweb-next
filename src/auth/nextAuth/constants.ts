/**
 * How long a session's permissions and memberships are trusted before they are read again, in
 * milliseconds.
 */
export const permissionsMaxAge = 5 * 60 * 1000

/**
 * How long a session token is trusted before its login session is read again, in milliseconds. At 0 it is read at each
 * request, so a session that is ended, or whose permissions are changed, is so at the next one.
 *
 * Above 0 a request with a token read more recently than this reads nothing, and in return a logout, a new password, a
 * deactivated account and a changed permission may take that long to be seen, on every device. So may what the user
 * changes themselves, such as their theme.
 *
 * The token must also reach the cookie to save anything: a page cannot write the cookie, so a token a render has checked
 * again is only kept when the browser next asks for the session at `/api/auth/session`. Until then each request reads
 * the login session.
 */
export const revocationCheckMaxAge = 0

/**
 * How long a session lives after it was last used, in milliseconds. NextAuth's default, which authOptions leaves
 * as it is.
 */
export const sessionMaxAge = 30 * 24 * 60 * 60 * 1000

/**
 * How long a session's permissions and memberships are trusted before they are read again, in
 * milliseconds.
 */
export const permissionsMaxAge = 5 * 60 * 1000

/**
 * How long a session lives after it was last used, in milliseconds. NextAuth's default, which authOptions leaves
 * as it is.
 */
export const sessionMaxAge = 30 * 24 * 60 * 60 * 1000

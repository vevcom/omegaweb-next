/**
 * What leads to no user of that name where a username stands in an address of Omega's site: the reader's own
 * pages, and the two a browser takes out of any address, also when they are encoded.
 */
export const unreachableUsernames = ['me', '.', '..']

/** The path of a user's pages under a site's root. A username may hold any character, so it is encoded. */
export function userPath({ username }: { username: string }, page?: string) {
    const profile = `/users/${encodeURIComponent(username)}`
    return page === undefined ? profile : `${profile}/${page}`
}

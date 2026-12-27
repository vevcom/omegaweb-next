/** The path of a user's pages under a site's root. A username may hold any character, so it is encoded. */
export function userPath({ username }: { username: string }, page?: string) {
    const profile = `/users/${encodeURIComponent(username)}`
    return page === undefined ? profile : `${profile}/${page}`
}

const oneYearInSeconds = 60 * 60 * 24 * 365

/**
 * Keeps in the browser how a visitor wants the site, in a cookie so that the server can render it so. Safari keeps one
 * written by a script for a week alone.
 */
export function keepInCookie(name: string, value: string) {
    document.cookie = `${name}=${value}; path=/; max-age=${oneYearInSeconds}; samesite=lax`
}

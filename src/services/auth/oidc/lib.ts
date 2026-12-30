export const oidcLib = {
    /** Whether `uri` is a path of `origin` that `path` takes, with nothing after it. */
    isCallbackOf: (origin: string, path: RegExp) => (uri: string): boolean => {
        const url = URL.parse(uri)
        return url !== null
            && url.origin === origin
            && path.test(url.pathname)
            && url.search === ''
            && url.hash === ''
    },

    /**
     * Whether a code may be sent to `uri` at all: over https, or over http to localhost alone, with no
     * user info and no fragment, and written as a browser writes it, so that it leads where it reads.
     */
    isCallbackAddress: (uri: string): boolean => {
        const url = URL.parse(uri)
        return url !== null
            && (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost'))
            && url.username === ''
            && url.password === ''
            && !uri.includes('#')
            && (url.href === uri || url.href === `${uri}/`)
    },

    /**
     * The client id and secret of a Basic header, each form encoded before the two were joined, see
     * RFC 6749 section 2.3.1. Null for any other header.
     */
    basicCredentialsOf: (authorization: string): { clientId: string, clientSecret: string } | null => {
        const encoded = /^Basic +(\S+)$/i.exec(authorization)?.[1]
        if (!encoded) return null
        try {
            const joined = atob(encoded)
            const colon = joined.indexOf(':')
            return colon === -1 ? null : {
                clientId: formDecoded(joined.slice(0, colon)),
                clientSecret: formDecoded(joined.slice(colon + 1)),
            }
        } catch {
            return null
        }
    },
} as const

function formDecoded(value: string): string {
    return decodeURIComponent(value.replaceAll('+', ' '))
}

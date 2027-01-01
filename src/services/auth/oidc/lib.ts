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
} as const

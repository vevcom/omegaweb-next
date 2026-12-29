import '@ow-server-only'

export type OriginAndHost = { origin: string, host: string }

/** The origin and the host of the web address an environment variable holds. Null where it is not set. */
export function originAndHostOf(envName: string): OriginAndHost | null {
    const url = process.env[envName]
    if (!url) return null
    const parsed = URL.parse(url)
    // Without its scheme, an address with a port is read as a url whose scheme is the host.
    if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error(`${envName} is not a url with http or https: ${url}`)
    }
    return { origin: parsed.origin, host: parsed.hostname.toLowerCase() }
}

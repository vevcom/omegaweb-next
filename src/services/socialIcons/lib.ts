import type { SocialPlatformConfig } from './constants'

export const socialIconsLib = {
    readInput,
} as const

/**
 * The input in what a user wrote, which is the input itself or the address of the page on the platform, or null where
 * there is none. In an address it is the path, or the part whose own link is that address, so a platform says only how
 * its link is made.
 */
function readInput(platform: SocialPlatformConfig, written: string): string | null {
    const address = addressOf(platform, written)
    if (!address) {
        const input = written.replace(/^@/, '')
        return platform.input.test(input) ? input : null
    }
    const path = pathOf(address).replace(/^@/, '')
    if (platform.input.test(path)) return path
    return partsOf(address).find(part => (
        platform.input.test(part) && isSamePage(new URL(platform.link(part)), address)
    )) ?? null
}

/** What was written as an address, with or without its protocol, when it is on the platform. */
function addressOf({ link, example, otherHosts = [] }: SocialPlatformConfig, written: string) {
    const text = /^https?:/i.test(written) ? written : `https://${written}`
    if (!URL.canParse(text)) return null
    const url = new URL(text)
    const hosts = [new URL(link(example)).host, ...otherHosts].map(withoutWww)
    return hosts.includes(withoutWww(url.host)) ? url : null
}

/** What may be the input of a link that has more in it: each end of the path, and each value of the query. */
function partsOf(url: URL) {
    const segments = pathOf(url).split('/')
    return [
        ...segments.map((_, index) => segments.slice(index).join('/').replace(/^@/, '')),
        ...Array.from(url.searchParams.values()),
    ]
}

/** The query of the address may hold more, such as who shared it. */
function isSamePage(link: URL, address: URL) {
    return pathOf(link) === pathOf(address)
        && Array.from(link.searchParams).every(([key, value]) => address.searchParams.get(key) === value)
}

function pathOf({ pathname }: URL) {
    const path = pathname.replace(/^\/+|\/+$/g, '')
    try {
        return decodeURIComponent(path)
    } catch {
        return path
    }
}

function withoutWww(host: string) {
    return host.replace(/^www\./, '')
}

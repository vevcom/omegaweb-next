import '@ow-server-only'
import { ServiceError } from '@/services/error'
import { DomainContext } from '@/lib/sites/context'

/**
 * The `beforeRun` of an owner whose link leads out of the site alone: its update takes a whole https address of no
 * domain of ours, or an empty one, which is no link yet.
 */
export function externalOnly({ data: { url } }: { data: { url?: string } }) {
    if (!url || isExternalHttps(url)) return
    throw new ServiceError('BAD DATA', [{
        path: ['url'],
        message: 'Lenken må være en hel adresse utenfor nettsiden, som begynner med https://',
    }])
}

function isExternalHttps(url: string) {
    if (!/^https:\/\//i.test(url)) return false
    const { hostname, port } = new URL(url)
    // A dot after the name leads to the same host.
    const name = hostname.replace(/\.$/, '')
    return !isOurs(name) && !isOurs(`${name}:${port}`)
}

function isOurs(host: string) {
    return DomainContext.fromAppPath(host, '/').origin() !== null || DomainContext.domainOfAlias(host) !== null
}

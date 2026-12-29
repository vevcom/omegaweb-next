import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'

export const mailLib = {
    validMailAddressDomains,
    isOwnMailAddress,
    noReplyAddress,
} as const

/**
 * The domains mail is ours on: every domain of the sites in sites.json, Omega's main domain among
 * them. Aliases and senders are on one of them, external addresses on none. The mail server sync
 * creates every one of them on the mail server, see lib/mailServerSync/sync.ts. Read from
 * DomainContext, which the server configures at start and the browser from what the page hands it,
 * so a schema checks an address the same in both.
 */
function validMailAddressDomains(): string[] {
    return DomainContext.hostNames()
}

/** Whether an address is on one of our mail domains, whatever its case. */
function isOwnMailAddress(address: string): boolean {
    const domain = address.split('@').at(-1)?.trim().toLowerCase()
    return domain !== undefined && validMailAddressDomains().includes(domain)
}

/** Omega's sender for mail no one is meant to answer, on Omega's mail domain. */
function noReplyAddress(): string {
    return `noreply@${DomainContext.mailDomainOf(Site.root)}`
}

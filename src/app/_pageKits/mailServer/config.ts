import type { PageKitConfig } from '@/lib/routes/pageKit'
import type { SiteName } from '@/lib/sites/site'

/**
 * The mail server admin where it is mounted. Every site administers the same mail server, and every
 * mail domain is offered everywhere.
 */
export type MailServerPages = PageKitConfig<MailServerPagesConfig>

/** What differs between the mounts of the mail server admin. */
export type MailServerPagesConfig = {
    /** The site whose main domain the alias form has selected to begin with. */
    defaultDomainOfSite: SiteName,
}

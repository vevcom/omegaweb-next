import type { MailServerPages } from '@/pageKits/mailServer/config'

/** The mail server admin in the revue site's admin panel. */
export const revueMailServerPages: MailServerPages = {
    mount: { site: 'REVUE', mount: '/admin/mail' },
    config: { defaultDomainOfSite: 'REVUE' },
}

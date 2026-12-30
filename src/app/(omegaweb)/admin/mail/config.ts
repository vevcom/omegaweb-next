import type { MailServerPages } from '@/pageKits/mailServer/config'

/** The mail server admin in Omega's admin panel. */
export const omegaMailServerPages: MailServerPages = {
    mount: { site: 'OMEGAWEB', mount: '/admin/mail' },
    config: { defaultDomainOfSite: 'OMEGAWEB' },
}

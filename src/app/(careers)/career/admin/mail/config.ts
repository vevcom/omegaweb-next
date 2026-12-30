import type { MailServerPages } from '@/pageKits/mailServer/config'

/** The mail server admin in the career site's admin panel. */
export const careerMailServerPages: MailServerPages = {
    mount: { site: 'CAREERS', mount: '/admin/mail' },
    config: { defaultDomainOfSite: 'CAREERS' },
}

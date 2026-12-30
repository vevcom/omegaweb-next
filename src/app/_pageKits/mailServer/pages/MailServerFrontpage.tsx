import { mailServerRoutes } from '@/pageKits/mailServer/routes'
import { siteRedirect } from '@/app/domainContextOfRequest'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

/** The mount path itself: the mail server has a page per part, so this forwards to the most central of them. */
export const mailServerFrontpage = (config: MailServerPagesConfig) => async function MailServerFrontpage() {
    await siteRedirect(mailServerRoutes(config).part({ part: 'mailingList' }))
}

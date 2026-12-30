import { mailServerPageKit } from '@/pageKits/mailServer/kit'
import { siteRedirect } from '@/app/domainContextOfRequest'
import type { MailServerPages } from '@/pageKits/mailServer/config'

/** The mount path itself: the mail server has a page per part, so this forwards to the most central of them. */
export const mailServerFrontpage = (pages: MailServerPages) => async function MailServerFrontpage() {
    await siteRedirect(mailServerPageKit.routes(pages).part({ part: 'mailingList' }))
}

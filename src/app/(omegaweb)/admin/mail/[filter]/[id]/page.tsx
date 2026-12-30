import { omegaMailServerPages } from '@/app/(omegaweb)/admin/mail/config'
import { mailServerNodePage } from '@/pageKits/mailServer/pages/MailServerNodePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(mailServerNodePage(omegaMailServerPages))

export default page
export { generateMetadata }

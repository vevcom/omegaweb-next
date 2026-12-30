import { omegaMailServerPages } from '@/app/(omegaweb)/admin/mail/config'
import { mailServerPartPage } from '@/pageKits/mailServer/pages/MailServerPartPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(mailServerPartPage(omegaMailServerPages))

export default page
export { generateMetadata }

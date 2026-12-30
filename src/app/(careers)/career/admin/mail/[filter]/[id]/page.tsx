import { careerMailServerPages } from '@/app/(careers)/career/admin/mail/config'
import { mailServerNodePage } from '@/pageKits/mailServer/pages/MailServerNodePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(mailServerNodePage(careerMailServerPages))

export default page
export { generateMetadata }

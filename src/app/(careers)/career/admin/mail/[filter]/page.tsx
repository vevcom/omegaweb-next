import { careerMailServerPages } from '@/app/(careers)/career/admin/mail/config'
import { mailServerPartPage } from '@/pageKits/mailServer/pages/MailServerPartPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(mailServerPartPage(careerMailServerPages))

export default page
export { generateMetadata }

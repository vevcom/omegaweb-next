import { revueMailServerPages } from '@/app/(revue)/revue/(static-theme)/admin/mail/config'
import { mailServerPartPage } from '@/pageKits/mailServer/pages/MailServerPartPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(mailServerPartPage(revueMailServerPages))

export default page
export { generateMetadata }

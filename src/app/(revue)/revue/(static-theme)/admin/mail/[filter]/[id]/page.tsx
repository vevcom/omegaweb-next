import { revueMailServerPages } from '@/app/(revue)/revue/(static-theme)/admin/mail/config'
import { mailServerNodePage } from '@/pageKits/mailServer/pages/MailServerNodePage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(mailServerNodePage(revueMailServerPages))

export default page
export { generateMetadata }

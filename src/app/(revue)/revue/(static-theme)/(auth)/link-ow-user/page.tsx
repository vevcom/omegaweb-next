import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { linkOwUserPage } from '@/pageKits/auth/pages/LinkOwUserPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(linkOwUserPage(revueAuthPages))

export default page
export { generateMetadata }

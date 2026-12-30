import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { linkOwUserPage } from '@/pageKits/auth/pages/LinkOwUserPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(linkOwUserPage(omegaAuthPages))

export default page
export { generateMetadata }

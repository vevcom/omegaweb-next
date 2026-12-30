import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { linkOwUserPage } from '@/pageKits/auth/pages/LinkOwUserPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(linkOwUserPage(careersAuthPages))

export default page
export { generateMetadata }

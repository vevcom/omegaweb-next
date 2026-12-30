import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { loginPage } from '@/pageKits/auth/pages/LoginPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(loginPage(omegaAuthPages))

export default page
export { generateMetadata }

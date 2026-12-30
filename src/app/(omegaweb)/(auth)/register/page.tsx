import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { registerPage } from '@/pageKits/auth/pages/RegisterPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(registerPage(omegaAuthPages))

export default page
export { generateMetadata }

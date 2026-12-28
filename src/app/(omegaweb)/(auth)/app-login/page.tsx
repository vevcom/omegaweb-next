import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { appLoginPage } from '@/pageKits/auth/pages/AppLoginPage'

const { page, generateMetadata } = appLoginPage(omegaAuthPages)

export default page
export { generateMetadata }

import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { registerEmailPage } from '@/pageKits/auth/pages/RegisterEmailPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(registerEmailPage(omegaAuthPages))

export default page
export { generateMetadata }

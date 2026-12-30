import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { verifyEmailPage } from '@/pageKits/auth/pages/VerifyEmailPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(verifyEmailPage(omegaAuthPages))

export default page
export { generateMetadata }

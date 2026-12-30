import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { sendResetPasswordEmailPage } from '@/pageKits/auth/pages/SendResetPasswordEmailPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(sendResetPasswordEmailPage(omegaAuthPages))

export default page
export { generateMetadata }

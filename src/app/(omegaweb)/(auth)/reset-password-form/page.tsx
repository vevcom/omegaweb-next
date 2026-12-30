import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { resetPasswordFormPage } from '@/pageKits/auth/pages/ResetPasswordFormPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(resetPasswordFormPage(omegaAuthPages))

export default page
export { generateMetadata }

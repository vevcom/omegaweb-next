import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { resetPasswordFormPage } from '@/pageKits/auth/pages/ResetPasswordFormPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(resetPasswordFormPage(careersAuthPages))

export default page
export { generateMetadata }

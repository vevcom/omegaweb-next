import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { sendResetPasswordEmailPage } from '@/pageKits/auth/pages/SendResetPasswordEmailPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(sendResetPasswordEmailPage(careersAuthPages))

export default page
export { generateMetadata }

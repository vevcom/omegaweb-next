import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { sendResetPasswordEmailPage } from '@/pageKits/auth/pages/SendResetPasswordEmailPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(sendResetPasswordEmailPage(revueAuthPages))

export default page
export { generateMetadata }

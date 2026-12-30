import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { resetPasswordFormPage } from '@/pageKits/auth/pages/ResetPasswordFormPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(resetPasswordFormPage(revueAuthPages))

export default page
export { generateMetadata }

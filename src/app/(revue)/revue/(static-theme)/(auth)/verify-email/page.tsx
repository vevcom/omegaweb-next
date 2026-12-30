import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { verifyEmailPage } from '@/pageKits/auth/pages/VerifyEmailPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(verifyEmailPage(revueAuthPages))

export default page
export { generateMetadata }

import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { verifyEmailPage } from '@/pageKits/auth/pages/VerifyEmailPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(verifyEmailPage(careersAuthPages))

export default page
export { generateMetadata }

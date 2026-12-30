import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { registerEmailPage } from '@/pageKits/auth/pages/RegisterEmailPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(registerEmailPage(careersAuthPages))

export default page
export { generateMetadata }

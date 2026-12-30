import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { loginPage } from '@/pageKits/auth/pages/LoginPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(loginPage(careersAuthPages))

export default page
export { generateMetadata }

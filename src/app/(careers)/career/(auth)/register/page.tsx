import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { registerPage } from '@/pageKits/auth/pages/RegisterPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(registerPage(careersAuthPages))

export default page
export { generateMetadata }

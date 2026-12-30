import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { loginPage } from '@/pageKits/auth/pages/LoginPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(loginPage(revueAuthPages))

export default page
export { generateMetadata }

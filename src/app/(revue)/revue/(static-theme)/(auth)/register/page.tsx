import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { registerPage } from '@/pageKits/auth/pages/RegisterPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(registerPage(revueAuthPages))

export default page
export { generateMetadata }

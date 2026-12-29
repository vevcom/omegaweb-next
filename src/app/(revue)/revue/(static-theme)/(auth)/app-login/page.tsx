import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { appLoginPage } from '@/pageKits/auth/pages/AppLoginPage'

const { page, generateMetadata } = appLoginPage(revueAuthPages)

export default page
export { generateMetadata }

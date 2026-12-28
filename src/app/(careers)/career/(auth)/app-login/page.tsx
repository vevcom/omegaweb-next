import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { appLoginPage } from '@/pageKits/auth/pages/AppLoginPage'

const { page, generateMetadata } = appLoginPage(careersAuthPages)

export default page
export { generateMetadata }

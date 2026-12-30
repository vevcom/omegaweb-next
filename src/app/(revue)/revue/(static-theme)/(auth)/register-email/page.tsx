import { revueAuthPages } from '@/app/(revue)/revue/(static-theme)/(auth)/config'
import { registerEmailPage } from '@/pageKits/auth/pages/RegisterEmailPage'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage(registerEmailPage(revueAuthPages))

export default page
export { generateMetadata }

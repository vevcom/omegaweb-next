import CompanyLoginForm from './CompanyLoginForm'
import { companyLoginCallbackUrl } from './companyLoginCallbackUrl'
import { companyLoginRoutes } from './routes'
import { serverPage } from '@/app/ServerPage'

/** Where a company user signs in. */
const { page, generateMetadata } = serverPage({
    route: companyLoginRoutes.page,
    servedOn: 'auth-domain',
    operation: ({ searchParams }) => ({ callbackUrl: companyLoginCallbackUrl(searchParams.callbackUrl) }),
    metadata: () => ({ title: 'Bedriftsinnlogging' }),
    render: ({ data }) => <CompanyLoginForm callbackUrl={data.callbackUrl} />,
})

export default page
export { generateMetadata }

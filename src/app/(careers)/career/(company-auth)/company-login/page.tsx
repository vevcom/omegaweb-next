import CompanyLoginForm from './CompanyLoginForm'
import { companyLoginCallbackUrl } from './companyLoginCallbackUrl'
import { texts } from '@/app/(careers)/career/(company-auth)/texts'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

/** Where a company user signs in. */
const { page, generateMetadata } = serverPage({
    servedOn: 'auth-domain',
    operation: ({ searchParams }: PageOperationArgs) => ({ callbackUrl: companyLoginCallbackUrl(searchParams) }),
    metadata: () => ({ title: texts.companyLogin }),
    render: ({ data }) => <CompanyLoginForm callbackUrl={data.callbackUrl} />,
})

export default page
export { generateMetadata }

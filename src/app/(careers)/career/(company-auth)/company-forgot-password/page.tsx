import { SendResetPasswordEmailForm } from '@/app/(careers)/career/(company-auth)/companyUserAccountFlowComponents'
import { texts as flowTexts } from '@/components/AccountFlows/texts'
import { serverPage } from '@/app/ServerPage'

/** Where a company user who has forgotten their password asks for a link to choose a new one. */
const { page, generateMetadata } = serverPage({
    servedOn: 'auth-domain',
    operation: () => ({}),
    metadata: () => ({ title: flowTexts.forgotPassword }),
    render: () => <SendResetPasswordEmailForm />,
})

export default page
export { generateMetadata }

import { SendResetPasswordEmailForm } from '@/app/(careers)/career/(company-auth)/companyUserAccountFlowComponents'
import { companyForgotPasswordRoutes } from '@/app/(careers)/career/(company-auth)/company-forgot-password/routes'
import { serverPage } from '@/app/ServerPage'

/** Where a company user who has forgotten their password asks for a link to choose a new one. */
const { page, generateMetadata } = serverPage({
    route: companyForgotPasswordRoutes.page,
    servedOn: 'auth-domain',
    operation: () => ({}),
    metadata: () => ({ title: 'Glemt passord' }),
    render: () => <SendResetPasswordEmailForm />,
})

export default page
export { generateMetadata }

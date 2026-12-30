import { VerifyEmail } from '@/app/(careers)/career/(company-auth)/companyUserAccountFlowComponents'
import { companyVerifyEmailRoutes } from '@/app/(careers)/career/(company-auth)/company-verify-email/routes'
import { serverPage } from '@/app/ServerPage'

/** Where the link sent to a company user's new email leads. */
const { page, generateMetadata } = serverPage({
    route: companyVerifyEmailRoutes.page,
    servedOn: 'auth-domain',
    operation: ({ searchParams }) => ({ token: searchParams.token }),
    metadata: () => ({ title: 'Bekreft e-post' }),
    render: ({ data }) => (data.token ? <VerifyEmail token={data.token} /> : <>
        <h1>Ops</h1>
        <p>Lenken er ufullstendig. Be om en ny fra siden til brukeren.</p>
    </>),
})

export default page
export { generateMetadata }

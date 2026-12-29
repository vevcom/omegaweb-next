import { VerifyEmail } from '@/app/(careers)/career/(company-auth)/companyUserAccountFlowComponents'
import { texts } from '@/app/(careers)/career/(company-auth)/texts'
import { texts as authTexts } from '@/pageKits/auth/texts'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

/** Where the link sent to a company user's new email leads. */
const { page, generateMetadata } = serverPage({
    servedOn: 'auth-domain',
    operation: ({ searchParams }: PageOperationArgs) => ({ token: QueryParams.token.decode(searchParams) }),
    metadata: () => ({ title: authTexts.confirmEmail }),
    render: ({ data, pickText }) => (data.token ? <VerifyEmail token={data.token} /> : <>
        <h1>{pickText(authTexts.oops)}</h1>
        <p>{pickText(texts.emailLinkIncomplete)}</p>
    </>),
})

export default page
export { generateMetadata }

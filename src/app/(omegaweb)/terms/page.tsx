import PageWrapper from '@/components/PageWrapper/PageWrapper'
import TermsArticle from '@/components/Terms/TermsArticle'
import { omegaTermsRoutes } from '@/app/(omegaweb)/terms/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: omegaTermsRoutes.page,
    // The terms are read before they are accepted.
    allowUnregistered: true,
    operation: () => ({}),
    metadata: () => ({
        title: 'Vilkår og personvern',
        description: 'Vilkår for bruk av Veven og personvernerklæring for Sanctus Omega Broderskab.',
    }),
    render: () => (
        <PageWrapper>
            <TermsArticle />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

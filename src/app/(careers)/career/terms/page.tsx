import TermsArticle from '@/components/Terms/TermsArticle'
import { careerTermsRoutes } from '@/app/(careers)/career/terms/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: careerTermsRoutes.page,
    // The terms are read before they are accepted.
    allowUnregistered: true,
    operation: () => ({}),
    metadata: () => ({
        title: 'Vilkår og personvern',
        description: 'Vilkår for bruk av Veven og personvernerklæring for Sanctus Omega Broderskab.',
    }),
    render: () => (
        <div className="py-12">
            <TermsArticle />
        </div>
    ),
})

export default page
export { generateMetadata }

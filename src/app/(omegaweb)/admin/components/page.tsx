import Components from './Components'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.components,
    operation: ({ session }) => authorizeAdminPage('components', session),
    metadata: () => ({ title: 'Komponenter' }),
    render: () => (
        <PageWrapper>
            <Components />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

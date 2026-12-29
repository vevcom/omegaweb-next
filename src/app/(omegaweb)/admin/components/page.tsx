import Components from './Components'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ session }: PageOperationArgs) => authorizeAdminPage('components', session),
    metadata: () => ({ title: 'Komponenter' }),
    render: () => (
        <PageWrapper>
            <Components />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

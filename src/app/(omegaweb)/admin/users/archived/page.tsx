import ArchivedUserList from './ArchivedUserList'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ session }: PageOperationArgs) => authorizeAdminPage('users/archived', session),
    metadata: () => ({ title: 'Arkiverte brukere' }),
    render: () => (
        <PageWrapper fillHeight>
            <ArchivedUserList />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

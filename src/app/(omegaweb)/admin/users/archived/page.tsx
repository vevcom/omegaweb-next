import ArchivedUserList from './ArchivedUserList'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: adminRoutes.users.archived,
    operation: async ({ session }) => {
        await authorizeAdminPage('users/archived', session)
        return groupServerCapabilities.readExpandedOfAllTypes({})
    },
    metadata: () => ({ title: 'Arkiverte brukere' }),
    render: ({ data: groups }) => (
        <PageWrapper fillHeight>
            <ArchivedUserList groups={groups} />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

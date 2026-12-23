import ArchivedUserList from './ArchivedUserList'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('users/archived', session)
        return groupServerCapabilities.readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) } })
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

import PageWrapper from '@/components/PageWrapper/PageWrapper'
import UserList from '@/components/User/UserList/UserList'
import { UserPagingProvider } from '@/contexts/paging/UserPaging'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('users/archived', session)
        return readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) } })
    },
    metadata: () => ({ title: 'Arkiverte brukere' }),
    render: ({ data: groups }) => (
        <PageWrapper fillHeight>
            <UserPagingProvider
                serverRenderedData={[]}
                startPage={{
                    pageSize: 50,
                    page: 0,
                }}
                details={{
                    groups: [],
                    partOfName: '',
                    partition: 'archived',
                }}
            >
                <UserList groups={groups} />
            </UserPagingProvider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

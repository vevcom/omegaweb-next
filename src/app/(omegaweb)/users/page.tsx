import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import UserList from '@/components/User/UserList/UserList'
import CreateUserForm from '@/components/User/CreateUserForm'
import { UserPagingProvider } from '@/contexts/paging/UserPaging'
import UserListFiltersProvider from '@/contexts/UserListFilters'
import UserListFiltersToggle from '@/components/User/UserList/UserListFiltersToggle'
import { userAuth } from '@/services/users/auth'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ searchParams, session }: PageOperationArgs) => ({
        search: QueryParams.search.decode(searchParams) ?? '',
        groups: await readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) } }),
    }),
    capabilities: () => ({
        canCreate: userAuth.create,
    }),
    metadata: () => ({ title: 'Brukere' }),
    render: ({ data, capabilities }) => (
        <UserListFiltersProvider>
            <PageWrapper fillHeight search={{ value: data.search, label: 'Søk etter navn' }} headerItem={
                <div className="
                    flex items-center justify-end w-full gap-2
                    max-mobile:justify-between
                ">
                    <UserListFiltersToggle />
                    {capabilities.canCreate.authorized && (
                        <AddHeaderItemPopUp popUpKey="createUser">
                            <CreateUserForm className="min-w-[30vw] flex flex-col items-center justify-center" />
                        </AddHeaderItemPopUp>
                    )}
                </div>
            }>
                <div className="h-full">
                    <UserPagingProvider
                        serverRenderedData={[]}
                        startPage={{
                            pageSize: 50,
                            page: 0,
                        }}
                        details={{
                            groups: [],
                            partOfName: data.search,
                        }}
                    >
                        <UserList linksToUser={true} nameFromSearchParam groups={data.groups} />
                    </UserPagingProvider>
                </div>
            </PageWrapper>
        </UserListFiltersProvider>
    ),
})

export default page
export { generateMetadata }

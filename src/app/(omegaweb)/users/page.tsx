import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import UserList from '@/components/User/UserList/UserList'
import CreateUserForm from '@/components/User/CreateUserForm'
import UserListFiltersProvider from '@/contexts/UserListFilters'
import UserListFiltersToggle from '@/components/User/UserList/UserListFiltersToggle'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ searchParams }: PageOperationArgs) => ({
        search: QueryParams.search.decode(searchParams) ?? '',
    }),
    capabilities: () => ({
        create: { capability: userCapabilities.create },
    }),
    metadata: () => ({ title: 'Brukere' }),
    render: ({ data, allowed }) => (
        <UserListFiltersProvider>
            <PageWrapper fillHeight search={{ value: data.search, label: 'Søk etter navn' }} headerItem={
                <div className="
                    flex items-center justify-end w-full gap-2
                    max-mobile:justify-between
                ">
                    <UserListFiltersToggle />
                    {allowed.create.authorized && (
                        <AddHeaderItemPopUp popUpKey="createUser">
                            <CreateUserForm className="min-w-[30vw] flex flex-col items-center justify-center" />
                        </AddHeaderItemPopUp>
                    )}
                </div>
            }>
                <div className="h-full">
                    <UserList nameFromSearchParam />
                </div>
            </PageWrapper>
        </UserListFiltersProvider>
    ),
})

export default page
export { generateMetadata }

import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import UserList from '@/components/User/UserList/UserList'
import CreateUserForm from '@/components/User/CreateUserForm'
import { CreateUserSubmitter } from '@/components/User/CreateUserSubmitters'
import { Form } from '@/components/Form/Form'
import UserListFiltersProvider from '@/contexts/UserListFilters'
import UserListFiltersToggle from '@/components/User/UserList/UserListFiltersToggle'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ searchParams }: PageOperationArgs) => ({
        search: QueryParams.search.decode(searchParams) ?? '',
        groups: await groupServerCapabilities.readExpandedOfAllTypes({}),
    }),
    metadata: () => ({ title: 'Brukere' }),
    render: ({ data }) => (
        <UserListFiltersProvider>
            <PageWrapper fillHeight search={{ value: data.search, label: 'Søk etter navn' }} headerItem={
                <div className="
                    flex-1 min-w-0 flex items-center justify-end gap-2
                    max-mobile:justify-between
                ">
                    <UserListFiltersToggle />
                    <Form.Allowed submitter={CreateUserSubmitter}>
                        <AddHeaderItemPopUp popUpKey="createUser">
                            <CreateUserForm
                                popUpKey="createUser"
                                className="min-w-[30vw] flex flex-col items-center justify-center"
                            />
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                </div>
            }>
                <div className="h-full">
                    <UserList nameFromSearchParam groups={data.groups} />
                </div>
            </PageWrapper>
        </UserListFiltersProvider>
    ),
})

export default page
export { generateMetadata }

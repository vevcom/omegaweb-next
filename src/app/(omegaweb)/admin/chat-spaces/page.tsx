import { CreateManualChatSpaceSubmitter } from './ManualChatSpaceSubmitters'
import { manualChatSpaceServerCapabilities } from '@/capabilities/manualChat/serverCapabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import EmptyRow from '@/components/Table/EmptyRow'
import Table from '@/components/Table/Table'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('chat-spaces', session)
        return manualChatSpaceServerCapabilities.readAll({})
    },
    metadata: () => ({ title: 'Chatområder' }),
    render: ({ data: spaces }) => (
        <PageWrapper
            createItem={
                <Form.Allowed submitter={CreateManualChatSpaceSubmitter}>
                    <AddHeaderItemPopUp popUpKey="create manual chat space">
                        <Form.Form
                            submitter={CreateManualChatSpaceSubmitter}
                            title="Opprett chatområde"
                            refreshOnSuccess
                            closePopUpOnSuccess="create manual chat space"
                        />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
            }
        >
            <p className="text-base-content/80 max-w-[70ch]">
                Chatområder som ikke er en komités. Hvert område styres av dem som velges til det, som bestemmer
                rommene og medlemmene. Komiteenes chatområder styres fra komiteens egen side.
            </p>
            <Table>
                <thead>
                    <tr>
                        <th>Navn</th>
                        <th>Styres av</th>
                        <th>Medlemmer</th>
                    </tr>
                </thead>
                <tbody>
                    {spaces.length === 0 && <EmptyRow columns={3}>Ingen chatområder ennå.</EmptyRow>}
                    {spaces.map(space => (
                        <tr key={space.id}>
                            <th>
                                <SiteLink href={appHref(`/admin/chat-spaces/${space.id}`)}>{space.name}</SiteLink>
                            </th>
                            <td>
                                {space.admins.length === 0 && 'Ingen ennå'}
                                {space.admins.map(admin => `${admin.firstname} ${admin.lastname}`).join(', ')}
                            </td>
                            <td>{space.memberCount}</td>
                        </tr>
                    ))}
                </tbody>
            </Table>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

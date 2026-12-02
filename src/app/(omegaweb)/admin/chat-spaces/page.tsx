import { CreateManualChatSpaceField, CreateManualChatSpaceSubmitter } from './manualChatSpaceSubmitters'
import { manualChatSpaceOperations } from '@/services/manualChat/operations'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('chat-spaces', session)
        return manualChatSpaceOperations.readAll({})
    },
    capabilities: () => ({ canCreate: { capability: manualChatSpaceCapabilities.create } }),
    metadata: () => ({ title: 'Chatområder' }),
    render: ({ data: spaces, capabilities }) => (
        <PageWrapper
            headerItem={capabilities.canCreate.authorized && (
                <AddHeaderItemPopUp popUpKey="create manual chat space">
                    <CreateManualChatSpaceSubmitter title="Opprett chatområde" refreshOnSuccess>
                        <CreateManualChatSpaceField kind="string" name="name" label="Navn" />
                    </CreateManualChatSpaceSubmitter>
                </AddHeaderItemPopUp>
            )}
        >
            <p className="text-base-content/80 max-w-[70ch]">
                Chatområder som ikke er en komités. Hvert område styres av dem som velges til det, som bestemmer
                rommene og medlemmene. Komiteenes chatområder styres fra komiteens egen side.
            </p>
            <table className="ohma-table">
                <thead>
                    <tr>
                        <th>Navn</th>
                        <th>Styres av</th>
                        <th>Medlemmer</th>
                    </tr>
                </thead>
                <tbody>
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
            </table>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

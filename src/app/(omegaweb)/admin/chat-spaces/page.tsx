import { CreateManualChatSpaceSubmitter } from './ManualChatSpaceSubmitters'
import { texts } from './texts'
import { manualChatSpaceServerCapabilities } from '@/capabilities/manualChat/serverCapabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import SiteLink from '@/components/SiteLink/SiteLink'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('chat-spaces', session)
        return manualChatSpaceServerCapabilities.readAll({})
    },
    metadata: () => ({ title: texts.chatSpaces }),
    render: ({ data: spaces, pickText }) => (
        <PageWrapper
            headerItem={
                <Form.Allowed submitter={CreateManualChatSpaceSubmitter}>
                    <AddHeaderItemPopUp popUpKey="create manual chat space">
                        <Form.Form submitter={CreateManualChatSpaceSubmitter} title="Opprett chatområde" refreshOnSuccess />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
            }
        >
            <p className="text-base-content/80 max-w-[70ch]">
                {pickText(texts.whatTheyAre)}
            </p>
            <table className="ohma-table">
                <thead>
                    <tr>
                        <th>{pickText(texts.name)}</th>
                        <th>{pickText(texts.runBy)}</th>
                        <th>{pickText(texts.members)}</th>
                    </tr>
                </thead>
                <tbody>
                    {spaces.map(space => (
                        <tr key={space.id}>
                            <th>
                                <SiteLink href={appHref(`/admin/chat-spaces/${space.id}`)}>{space.name}</SiteLink>
                            </th>
                            <td>
                                {space.admins.length === 0 && pickText(texts.nobodyYet)}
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

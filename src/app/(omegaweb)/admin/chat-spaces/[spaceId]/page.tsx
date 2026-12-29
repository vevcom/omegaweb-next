import SpaceAdmins from './SpaceAdmins'
import { DestroyManualChatSpaceSubmitter } from './ManualChatSpaceSubmitters'
import { chatSpaceAuthorizerData } from '@/components/Chat/SpaceAdmin/chatSpaceAuthorizerData'
import { manualChatSpaceClientCapabilities } from '@/capabilities/manualChat/clientCapabilities'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { SpaceAdmin } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import { texts as spaceAdminTexts } from '@/components/Chat/SpaceAdmin/texts'
import SpaceName from '@/components/Chat/SpaceAdmin/SpaceName'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { manualChatSpaceServerCapabilities } from '@/capabilities/manualChat/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ params }: PageOperationArgs<{ spaceId: string }>) =>
        manualChatSpaceServerCapabilities.read({ params: { spaceId: Number(params.spaceId) } }),
    capabilities: ({ admins }) => ({
        addMembers: {
            capability: manualChatSpaceCapabilities.chatSpace.addMembers,
            authorizerData: { adminUserIds: admins.map(admin => admin.id) },
        },
        addAdmins: { capability: manualChatSpaceCapabilities.addAdmins },
    }),
    metadata: ({ space }) => ({ title: space.name }),
    render: ({ data: { space, rooms, members, admins }, allowed, pickText }) => (
        <PageWrapper>
            <div className="flex flex-col gap-8">
                <p className="text-base-content/80">
                    {pickText(spaceAdminTexts.decidedHere)}
                    {!space.onHomeserver && ` ${pickText(spaceAdminTexts.spaceIsBeingCreated)}`}
                </p>
                <SpaceName
                    capabilities={ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpaceName')}
                    space={space}
                />
                <WithGroups
                    when={allowed.addMembers.authorized || allowed.addAdmins.authorized}
                    fallback={<Skeleton className="h-[40rem] w-full" />}
                >
                    <SpaceAdmin capabilities={boundSpace(admins)} space={space} rooms={rooms} members={members} />
                    <SpaceAdmins spaceId={space.id} admins={admins} />
                </WithGroups>
                <Form.Form
                    submitter={Submitter.bind(DestroyManualChatSpaceSubmitter, { params: { spaceId: space.id } })}
                    submitText={spaceAdminTexts.deleteSpace}
                    submitColor="error"
                    confirmation={{
                        confirm: true,
                        text: 'Slette chatområdet? Alle blir tatt ut av det og rommene i det, '
                            + 'og meldingene blir borte.',
                    }}
                />
            </div>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

/** The space's capabilities, each of whose authorizers lets the space's admins in. */
function boundSpace(admins: { id: number }[]) {
    return ClientCapabilities.bind(ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'), {
        authorizerData: chatSpaceAuthorizerData({ adminUserIds: admins.map(admin => admin.id) }),
    })
}

import SpaceAdmins from './SpaceAdmins'
import { DestroyManualChatSpaceSubmitter } from './ManualChatSpaceSubmitters'
import { manualChatSpaceClientCapabilities } from '@/capabilities/manualChat/clientCapabilities'
import { SpaceAdmin } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import SpaceName from '@/components/Chat/SpaceAdmin/SpaceName'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { manualChatSpaceOperations } from '@/services/manualChat/operations'
import { serverPage } from '@/app/ServerPage'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ params }: PageOperationArgs<{ spaceId: string }>) =>
        manualChatSpaceOperations.read({ params: { spaceId: Number(params.spaceId) } }),
    metadata: ({ space }) => ({ title: space.name }),
    render: ({ data: { space, rooms, members, admins } }) => (
        <PageWrapper>
            <div className="flex flex-col gap-8">
                <p className="text-base-content/80">
                    Rom og medlemmer bestemmes her. Endringer er på plass i chatten innen et halvt minutt.
                    {!space.onHomeserver && ' Chatområdet opprettes nå.'}
                </p>
                <SpaceName
                    capabilities={ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpaceName')}
                    space={space}
                />
                <SpaceAdmin capabilities={boundSpace(admins)} space={space} rooms={rooms} members={members} />
                <SpaceAdmins spaceId={space.id} admins={admins} />
                <Form.Form
                    submitter={Submitter.bind(DestroyManualChatSpaceSubmitter, { params: { spaceId: space.id } })}
                    navigateWith={appHref('/admin/chat-spaces')}
                    submitText="Slett chatområdet"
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

/** The space's capabilities, each of whose rules lets the space's admins in. */
function boundSpace(admins: { id: number }[]) {
    const ofAdmins = { adminUserIds: admins.map(admin => admin.id) }
    return ClientCapabilities.bind(ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'), {
        authorizerData: {
            read: ofAdmins,
            readMembers: ofAdmins,
            readRooms: ofAdmins,
            readAddableUsers: ofAdmins,
            addMembers: ofAdmins,
            removeMembers: ofAdmins,
            createRoom: ofAdmins,
            updateRoom: ofAdmins,
            destroyRoom: ofAdmins,
            addRoomMembers: ofAdmins,
            removeRoomMembers: ofAdmins,
        },
    })
}

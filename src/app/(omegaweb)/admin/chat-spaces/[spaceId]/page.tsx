import SpaceAdmins from './SpaceAdmins'
import { ManualSpaceAdmin, manualSpaceAdminSubmitters, manualSpaceNameSubmitters } from './manualSpaceAdmin'
import { DestroyManualChatSpaceSubmitter } from './ManualChatSpaceSubmitters'
import SpaceName from '@/components/Chat/SpaceAdmin/SpaceName'
import { Form } from '@/components/Form/Declared/Form'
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
                <SpaceName submitters={Form.boundSubmitters(manualSpaceNameSubmitters, {})} space={space} />
                <ManualSpaceAdmin
                    submitters={boundSpaceAdminSubmitters(admins)}
                    space={space}
                    rooms={rooms}
                    members={members}
                    authorizerData={{ adminUserIds: admins.map(admin => admin.id) }}
                />
                <SpaceAdmins spaceId={space.id} admins={admins} />
                <Form.Form
                    submitter={DestroyManualChatSpaceSubmitter}
                    params={{ spaceId: space.id }}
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

/** The space's submitters, each of whose rules lets the space's admins in. */
function boundSpaceAdminSubmitters(admins: { id: number }[]) {
    const ofAdmins = { adminUserIds: admins.map(admin => admin.id) }
    return Form.boundSubmitters(manualSpaceAdminSubmitters, {
        authorizerData: {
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

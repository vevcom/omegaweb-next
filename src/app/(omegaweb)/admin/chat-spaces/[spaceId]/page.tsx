import SpaceAdmins from './SpaceAdmins'
import { ManualChatSpaceNameSubmitter, ManualSpaceAdmin } from './manualSpaceAdmin'
import { DestroyManualChatSpaceSubmitter } from './manualChatSpaceSubmitters'
import SpaceName from '@/components/Chat/SpaceAdmin/SpaceName'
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
                <ManualChatSpaceNameSubmitter>
                    <SpaceName space={space} />
                </ManualChatSpaceNameSubmitter>
                <ManualSpaceAdmin
                    space={space}
                    rooms={rooms}
                    members={members}
                    authorizerData={{ adminUserIds: admins.map(admin => admin.id) }}
                />
                <SpaceAdmins spaceId={space.id} admins={admins} />
                <DestroyManualChatSpaceSubmitter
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

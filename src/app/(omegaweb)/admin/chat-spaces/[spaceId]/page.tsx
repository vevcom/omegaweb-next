import SpaceAdmins from './SpaceAdmins'
import { ManualChatSpaceNameSubmitter, ManualSpaceAdmin } from './manualSpaceAdmin'
import SpaceName from '@/components/Chat/SpaceAdmin/SpaceName'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import Form from '@/components/Form/Form'
import { configureAction } from '@/services/configureAction'
import { manualChatSpaceOperations } from '@/services/manualChat/operations'
import { manualChatSpaceAuth } from '@/services/manualChat/auth'
import {
    addManualChatSpaceAdminsAction,
    destroyManualChatSpaceAction,
    removeManualChatSpaceAdminsAction,
} from '@/services/manualChat/actions'
import { serverPage } from '@/app/ServerPage'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: ({ params }: PageOperationArgs<{ spaceId: string }>) =>
        manualChatSpaceOperations.read({ params: { spaceId: Number(params.spaceId) } }),
    capabilities: () => ({
        canDestroy: manualChatSpaceAuth.destroy,
        canPickAdmins: manualChatSpaceAuth.addAdmins,
    }),
    metadata: ({ space }) => ({ title: space.name }),
    render: ({ data: { space, rooms, members, admins }, capabilities }) => {
        const ofSpace = { params: { spaceId: space.id } }
        return (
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
                    <SpaceAdmins
                        spaceId={space.id}
                        admins={admins}
                        actions={capabilities.canPickAdmins.authorized ? {
                            addAdmins: addManualChatSpaceAdminsAction,
                            removeAdmins: removeManualChatSpaceAdminsAction,
                        } : undefined}
                    />
                    {capabilities.canDestroy.authorized && (
                        <Form
                            submitText="Slett chatområdet"
                            submitColor="error"
                            action={configureAction(destroyManualChatSpaceAction, ofSpace)}
                            navigateOnSuccess={appHref('/admin/chat-spaces')}
                            confirmation={{
                                confirm: true,
                                text: 'Slette chatområdet? Alle blir tatt ut av det og rommene i det, '
                                    + 'og meldingene blir borte.',
                            }}
                        />
                    )}
                </div>
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }

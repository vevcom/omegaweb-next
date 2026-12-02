import ChatSpacePeople from './ChatSpacePeople'
import { CommitteeSpaceAdmin } from './committeeSpaceAdmin'
import { CreateCommitteeChatSpaceSubmitter, DestroyCommitteeChatSpaceSubmitter } from './committeeChatSpaceSubmitters'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import { committeeChatSpaceOperations } from '@/services/groups/committees/chatSpace'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ shortName: string }>) => {
        const committee = await getCommittee(params.shortName)
        const chatSpace = await committeeChatSpaceOperations.read({ params: { groupId: committee.groupId } })
        return { committee, chatSpace }
    },
    capabilities: ({ committee: { groupId, group } }) => ({
        create: {
            capability: committeeCapabilities.createChatSpace,
            authorizerData: { groupId, pensioned: group.pensioned },
        },
        destroy: { capability: committeeCapabilities.chatSpace.destroy, authorizerData: { groupId } },
    }),
    metadata: ({ committee }) => ({ title: `Chat for ${committee.name}` }),
    render: ({ data: { committee, chatSpace }, allowed }) => {
        if (!chatSpace) {
            return (
                <div className="flex flex-col gap-4">
                    <h2>Chat</h2>
                    <p>
                        {committee.name} har ikke noe chatområde. Et chatområde er komiteens egne rom på chatten, der
                        de aktive medlemmene er med av seg selv.
                    </p>
                    {allowed.create.authorized && (
                        <CreateCommitteeChatSpaceSubmitter
                            params={{ groupId: committee.groupId }}
                            authorizerData={{ groupId: committee.groupId, pensioned: committee.group.pensioned }}
                            submitText="Opprett chatområde"
                            refreshOnSuccess
                        />
                    )}
                </div>
            )
        }

        const { space, rooms, members, people } = chatSpace
        const { groupId } = committee

        return (
            <div className="flex flex-col gap-8">
                <header className="
                    flex flex-col gap-2
                    [&_h2]:m-0
                ">
                    <h2>Chat for {committee.name}</h2>
                    <p className="text-base-content/80">
                        Rom og medlemmer bestemmes her. Endringer er på plass i chatten innen et halvt minutt.
                        {!space.onHomeserver && ' Chatområdet opprettes nå.'}
                    </p>
                </header>
                <CommitteeSpaceAdmin
                    space={space}
                    rooms={rooms}
                    members={members}
                    implementationParams={{ groupId }}
                    authorizerData={{ groupId }}
                    membersSection={<ChatSpacePeople spaceId={space.id} groupId={groupId} people={people} />}
                />
                {allowed.destroy.authorized && (
                    <DestroyCommitteeChatSpaceSubmitter
                        params={{ spaceId: space.id }}
                        implementationParams={{ groupId }}
                        authorizerData={{ groupId }}
                        submitText="Slett chatområdet"
                        submitColor="error"
                        refreshOnSuccess
                        confirmation={{
                            confirm: true,
                            text: 'Slette chatområdet? Alle blir tatt ut av det og rommene i det, og meldingene blir borte.',
                        }}
                    />
                )}
            </div>
        )
    },
})

export default page
export { generateMetadata }

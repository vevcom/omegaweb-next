import ChatSpacePeople from './ChatSpacePeople'
import { CreateCommitteeChatSpaceSubmitter, DestroyCommitteeChatSpaceSubmitter } from './committeeChatSpaceSubmitters'
import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import { committeeChatSpaceOperations } from '@/services/groups/committees/chatSpace'
import { SpaceAdmin } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ shortName: string }>) => {
        const committee = await getCommittee(params.shortName)
        const chatSpace = await committeeChatSpaceOperations.read({ params: { groupId: committee.groupId } })
        return { committee, chatSpace }
    },
    metadata: ({ committee }) => ({ title: `Chat for ${committee.name}` }),
    render: ({ data: { committee, chatSpace } }) => {
        if (!chatSpace) {
            return (
                <div className="flex flex-col gap-4">
                    <h2>Chat</h2>
                    <p>
                        {committee.name} har ikke noe chatområde. Et chatområde er komiteens egne rom på chatten, der
                        de aktive medlemmene er med av seg selv.
                    </p>
                    <Form.Form
                        submitter={Submitter.bind(CreateCommitteeChatSpaceSubmitter, {
                            params: { groupId: committee.groupId },
                            authorizerData: { groupId: committee.groupId, pensioned: committee.group.pensioned },
                        })}
                        submitText="Opprett chatområde"
                        refreshOnSuccess
                    />
                </div>
            )
        }

        const { space, rooms, members, people } = chatSpace
        const { groupId } = committee
        const bound = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'chatSpace'), {
            implementationParams: { groupId },
            authorizerData: {
                read: { groupId },
                readMembers: { groupId },
                readRooms: { groupId },
                destroy: { groupId },
                readAddableUsers: { groupId },
                addMembers: { groupId },
                removeMembers: { groupId },
                createRoom: { groupId },
                updateRoom: { groupId },
                destroyRoom: { groupId },
                addRoomMembers: { groupId },
                removeRoomMembers: { groupId },
            },
        })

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
                <SpaceAdmin
                    capabilities={bound}
                    space={space}
                    rooms={rooms}
                    members={members}
                    membersSection={<ChatSpacePeople capabilities={bound} spaceId={space.id} people={people} />}
                />
                <Form.Form
                    submitter={Submitter.bind(DestroyCommitteeChatSpaceSubmitter, {
                        params: { spaceId: space.id },
                        implementationParams: { groupId },
                        authorizerData: { groupId },
                    })}
                    submitText="Slett chatområdet"
                    submitColor="error"
                    refreshOnSuccess
                    confirmation={{
                        confirm: true,
                        text: 'Slette chatområdet? Alle blir tatt ut av det og rommene i det, og meldingene blir borte.',
                    }}
                />
            </div>
        )
    },
})

export default page
export { generateMetadata }

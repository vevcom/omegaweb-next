import ChatSpacePeople from './ChatSpacePeople'
import { CreateCommitteeChatSpaceSubmitter, DestroyCommitteeChatSpaceSubmitter } from './committeeChatSpaceSubmitters'
import { texts } from './texts'
import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import getCommittee from '@/app/(omegaweb)/committees/[shortName]/getCommittee'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { chatSpaceAuthorizerData } from '@/components/Chat/SpaceAdmin/chatSpaceAuthorizerData'
import { texts as spaceAdminTexts } from '@/components/Chat/SpaceAdmin/texts'
import { SpaceAdmin } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ shortName: string }>) => {
        const committee = await getCommittee(params.shortName)
        const chatSpace = await committeeServerCapabilities.readChatSpace({ params: { groupId: committee.groupId } })
        return { committee, chatSpace }
    },
    capabilities: ({ committee }) => ({
        addMembers: {
            capability: committeeCapabilities.chatSpace.addMembers,
            authorizerData: { groupId: committee.groupId },
        },
    }),
    metadata: ({ committee }) => ({ title: texts.chatFor(committee.name) }),
    render: ({ data: { committee, chatSpace }, allowed, pickText }) => {
        if (!chatSpace) {
            return (
                <div className="flex flex-col gap-4">
                    <h2>{pickText(texts.chat)}</h2>
                    <p>
                        {pickText(texts.hasNoSpace(committee.name))}
                    </p>
                    <Form.Form
                        submitter={Submitter.bind(CreateCommitteeChatSpaceSubmitter, {
                            params: { groupId: committee.groupId },
                            authorizerData: { groupId: committee.groupId, pensioned: committee.group.pensioned },
                        })}
                        submitText={texts.createSpace}
                        refreshOnSuccess
                    />
                </div>
            )
        }

        const { space, rooms, members, people } = chatSpace
        const { groupId } = committee
        const bound = ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'chatSpace'), {
            implementationParams: { groupId },
            authorizerData: { ...chatSpaceAuthorizerData({ groupId }), destroy: { groupId } },
        })

        return (
            <div className="flex flex-col gap-8">
                <header className="
                    flex flex-col gap-2
                    [&_h2]:m-0
                ">
                    <h2>{pickText(texts.chatFor(committee.name))}</h2>
                    <p className="text-base-content/80">
                        {pickText(spaceAdminTexts.decidedHere)}
                        {!space.onHomeserver && ` ${pickText(spaceAdminTexts.spaceIsBeingCreated)}`}
                    </p>
                </header>
                <SpaceAdmin
                    capabilities={bound}
                    space={space}
                    rooms={rooms}
                    members={members}
                    membersSection={
                        <WithGroups when={allowed.addMembers.authorized} fallback={<Skeleton className="h-60 w-full" />}>
                            <ChatSpacePeople capabilities={bound} spaceId={space.id} people={people} />
                        </WithGroups>
                    }
                />
                <Form.Form
                    submitter={Submitter.bind(DestroyCommitteeChatSpaceSubmitter, {
                        params: { spaceId: space.id },
                        implementationParams: { groupId },
                        authorizerData: { groupId },
                    })}
                    submitText={spaceAdminTexts.deleteSpace}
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

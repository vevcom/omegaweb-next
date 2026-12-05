'use client'
import SpaceRooms from './SpaceRooms'
import SpaceMembers from './SpaceMembers'
import AddUsersPopUp from './AddUsersPopUp'
import { Form } from '@/components/Form/Declared/Form'
import useAction from '@/hooks/useAction'
import { useCallback } from 'react'
import type { ChatSpaceCapabilities, ChatSpaceSubmitters } from './SpaceSubSubmitters'
import type { ImplementationParamsInput, AuthorizerDataInput } from '@/hooks/useCapability'
import type { ChatSpaceMemberOverview, ChatSpaceRoomOverview } from '@/services/chat/spaces/types'
import type { Rule } from '@/services/serviceContract'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { ReactNode } from 'react'

/**
 * Where a space's rooms and members are managed, given the owner's submitters of `implementChatSpaceSubmitters`,
 * bound, each form shown to those its rule lets in. Those who can be added are read through the owner's
 * `readAddableUsers`, given the implementation params and the rule's data. `AddMembersPopUp` is the pop-up that
 * adds members, for an owner whose members section is its own.
 */
export function implementSpaceAdmin<EntryRule extends Rule, ImplementationParams = never>({ capabilities }: {
    capabilities: Pick<ChatSpaceCapabilities<EntryRule, ImplementationParams>, 'readAddableUsers'>,
}) {
    function SpaceAdmin(props: SpaceAdminProps<EntryRule, ImplementationParams>) {
        const { submitters, space, rooms, members, membersSection } = props
        return <div className="flex flex-col gap-8">
            <SpaceRooms submitters={submitters} spaceId={space.id} rooms={rooms} spaceMembers={members} />
            {membersSection ?? <SpaceMembers
                submitter={Form.under(submitters, 'removeMembers')}
                spaceId={space.id}
                members={members}
                addMembers={<AddMembersPopUp
                    {...props}
                    submitter={Form.under(submitters, 'addMembers')}
                    spaceId={space.id}
                    buttonText="Legg til medlemmer"
                    whoCanBeAdded="Bare de som har logget inn på chatten kan legges til."
                />}
            />}
        </div>
    }

    /** Shown to those who may read who can be added, with the form shown to those who may add them. */
    function AddMembersPopUp(props: AddMembersPopUpProps<EntryRule, ImplementationParams>) {
        const { submitter, spaceId, buttonText, whoCanBeAdded } = props
        const readAddableUsers = useAction(capabilities.readAddableUsers, props)
        const { sessionLoading, run } = readAddableUsers
        const read = useCallback<UserPageReader['read']>(
            paging => run({ params: { paging, spaceId } }),
            [run, spaceId],
        )
        if (!readAddableUsers.authorized) return null

        const popUpKey = `${buttonText} in chat space ${spaceId}`
        return <AddUsersPopUp popUpKey={popUpKey} buttonText={buttonText} whoCanBeAdded={whoCanBeAdded}>
            <Form.Form
                submitter={submitter}
                params={{ spaceId }}
                defaultValues={{ userIds: [] }}
                submitButton={false}
                refreshOnSuccess
                closePopUpOnSuccess={popUpKey}
                props={{ readPage: { sessionLoading, read } }}
            />
        </AddUsersPopUp>
    }

    return { SpaceAdmin, AddMembersPopUp } as const
}

/** What the owner gives the reading of those who can be added. */
type OwnerProps<EntryRule extends Rule, ImplementationParams> =
    & ImplementationParamsInput<ImplementationParams>
    & AuthorizerDataInput<EntryRule>

type SpaceAdminProps<EntryRule extends Rule, ImplementationParams> = OwnerProps<EntryRule, ImplementationParams> & {
    submitters: Form.BoundSubmitters<ChatSpaceSubmitters<EntryRule, ImplementationParams>>,
    space: { id: number, name: string },
    rooms: ChatSpaceRoomOverview[],
    members: ChatSpaceMemberOverview[],
    /** For an owner whose members are not simply added and removed. It stands where the list of members would. */
    membersSection?: ReactNode,
}

type AddMembersPopUpProps<EntryRule extends Rule, ImplementationParams> = OwnerProps<EntryRule, ImplementationParams> & {
    submitter: Form.BoundSubmitters<ChatSpaceSubmitters<EntryRule, ImplementationParams>['addMembers']>,
    spaceId: number,
    buttonText: string,
    whoCanBeAdded: string,
}

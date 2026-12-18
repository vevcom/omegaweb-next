'use client'
import SpaceRooms from './SpaceRooms'
import SpaceMembers from './SpaceMembers'
import AddUsersPopUp from './AddUsersPopUp'
import {
    AddMembersField,
    AddMembersSubSubmitter,
    AddMembersValues,
    AddRoomMembersSubSubmitter,
    CreateRoomSubSubmitter,
    DestroyRoomSubSubmitter,
    RemoveMembersSubSubmitter,
    RemoveRoomMembersSubSubmitter,
    UpdateRoomSubSubmitter,
} from './SpaceSubSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import useAction from '@/hooks/useAction'
import { useCallback } from 'react'
import type { ImplementationParamsInput, ImplementedCapabilities, AuthorizerDataInput } from '@/hooks/useCapability'
import type { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'
import type { ChatSpaceMemberOverview, ChatSpaceRoomOverview } from '@/services/chat/spaces/types'
import type { Rule } from '@/services/serviceContract'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { ReactNode } from 'react'

/**
 * Where a space's rooms and members are managed, from the capabilities of an owner's implementation
 * of `chatSpaceContract`. Each form of it is placed inside the owner's submitter of its entry,
 * given the implementation params and the rules' data once, and shown to those its rule lets in.
 * `AddMembersPopUp` is the pop-up that adds members, reading those who can be added through the
 * owner, for an owner whose members section is its own.
 */
export function implementSpaceAdmin<EntryRule extends Rule, ImplementationParams = never>({ capabilities }: {
    capabilities: ChatSpaceCapabilities<EntryRule, ImplementationParams>,
}) {
    const CreateRoomSubmitter = CreateRoomSubSubmitter.implement(capabilities.createRoom)
    const UpdateRoomSubmitter = UpdateRoomSubSubmitter.implement(capabilities.updateRoom)
    const DestroyRoomSubmitter = DestroyRoomSubSubmitter.implement(capabilities.destroyRoom)
    const AddRoomMembersSubmitter = AddRoomMembersSubSubmitter.implement(capabilities.addRoomMembers)
    const RemoveRoomMembersSubmitter = RemoveRoomMembersSubSubmitter.implement(capabilities.removeRoomMembers)
    const AddMembersSubmitter = AddMembersSubSubmitter.implement(capabilities.addMembers)
    const RemoveMembersSubmitter = RemoveMembersSubSubmitter.implement(capabilities.removeMembers)

    function SpaceAdmin(props: SpaceAdminProps<EntryRule, ImplementationParams>) {
        const { space, rooms, members, membersSection } = props
        return <CreateRoomSubmitter {...props}>
            <UpdateRoomSubmitter {...props}>
                <DestroyRoomSubmitter {...props}>
                    <AddRoomMembersSubmitter {...props}>
                        <RemoveRoomMembersSubmitter {...props}>
                            <AddMembersSubmitter {...props}>
                                <RemoveMembersSubmitter {...props}>
                                    <div className="flex flex-col gap-8">
                                        <SpaceRooms spaceId={space.id} rooms={rooms} spaceMembers={members} />
                                        {membersSection ?? <SpaceMembers
                                            spaceId={space.id}
                                            members={members}
                                            addMembers={<AddMembersPopUp
                                                {...props}
                                                spaceId={space.id}
                                                buttonText="Legg til medlemmer"
                                                whoCanBeAdded="Bare de som har logget inn på chatten kan legges til."
                                            />}
                                        />}
                                    </div>
                                </RemoveMembersSubmitter>
                            </AddMembersSubmitter>
                        </RemoveRoomMembersSubmitter>
                    </AddRoomMembersSubmitter>
                </DestroyRoomSubmitter>
            </UpdateRoomSubmitter>
        </CreateRoomSubmitter>
    }

    /** Shown to those who may set the space's members, and inside the owner's submitter of `addMembers`. */
    function AddMembersPopUp(props: AddMembersPopUpProps<EntryRule, ImplementationParams>) {
        const { spaceId, buttonText, whoCanBeAdded } = props
        const readAddableUsers = useAction(capabilities.readAddableUsers, props)
        const { sessionLoading, run } = readAddableUsers
        const read = useCallback<UserPageReader['read']>(
            paging => run({ params: { paging, spaceId } }),
            [run, spaceId],
        )
        if (!readAddableUsers.authorized) return null

        const popUpKey = `${buttonText} in chat space ${spaceId}`
        return <AddUsersPopUp popUpKey={popUpKey} buttonText={buttonText} whoCanBeAdded={whoCanBeAdded}>
            <AddMembersSubSubmitter
                params={{ spaceId }}
                defaultValues={{ userIds: [] }}
                submitButton={false}
                refreshOnSuccess
                closePopUpOnSuccess={popUpKey}
            >
                <AddMembersValues of={['userIds']}>
                    {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton>
                        Legg til {userIds.length} bruker(e)
                    </Form.SubmitButton>}
                </AddMembersValues>
                <AddMembersField
                    kind="users"
                    name="userIds"
                    label="Nye medlemmer"
                    readPage={{ sessionLoading, read }}
                />
            </AddMembersSubSubmitter>
        </AddUsersPopUp>
    }

    return { SpaceAdmin, AddMembersPopUp } as const
}

/** The capabilities of an owner's implementation of `chatSpaceContract`, as `defineCapabilities` gives them on its key. */
export type ChatSpaceCapabilities<EntryRule extends Rule, ImplementationParams> = ImplementedCapabilities<
    typeof chatSpaceContract,
    | 'readAddableUsers'
    | 'addMembers'
    | 'removeMembers'
    | 'createRoom'
    | 'updateRoom'
    | 'destroyRoom'
    | 'addRoomMembers'
    | 'removeRoomMembers',
    EntryRule,
    ImplementationParams
>

/** What the owner gives once, for every form of the space. */
type OwnerProps<EntryRule extends Rule, ImplementationParams> =
    & ImplementationParamsInput<ImplementationParams>
    & AuthorizerDataInput<EntryRule>

type SpaceAdminProps<EntryRule extends Rule, ImplementationParams> = OwnerProps<EntryRule, ImplementationParams> & {
    space: { id: number, name: string },
    rooms: ChatSpaceRoomOverview[],
    members: ChatSpaceMemberOverview[],
    /** For an owner whose members are not simply added and removed. It stands where the list of members would. */
    membersSection?: ReactNode,
}

type AddMembersPopUpProps<EntryRule extends Rule, ImplementationParams> = OwnerProps<EntryRule, ImplementationParams> & {
    spaceId: number,
    buttonText: string,
    whoCanBeAdded: string,
}

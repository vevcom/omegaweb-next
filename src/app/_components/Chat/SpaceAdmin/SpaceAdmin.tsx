'use client'
import SpaceRooms from './SpaceRooms'
import SpaceMembers from './SpaceMembers'
import AddUsersPopUp from './AddUsersPopUp'
import { AddMembersSubmitter } from './SpaceSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { useCallback } from 'react'
import type { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'
import type { ChatSpaceMemberOverview, ChatSpaceRoomOverview } from '@/services/chat/spaces/types'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { LanguageText } from '@/lib/languages'
import type { ReactNode } from 'react'

/**
 * Where a space's rooms and members are managed, given the owner's client capabilities of `chatSpaceContract`, each
 * form shown to those its authorizer lets in.
 */
export function SpaceAdmin({ capabilities, space, rooms, members, membersSection }: {
    capabilities: ClientCapabilities.Of<
        typeof chatSpaceContract,
        | 'readAddableUsers'
        | 'addMembers'
        | 'removeMembers'
        | 'createRoom'
        | 'updateRoom'
        | 'destroyRoom'
        | 'addRoomMembers'
        | 'removeRoomMembers'
    >,
    space: { id: number, name: string },
    rooms: ChatSpaceRoomOverview[],
    members: ChatSpaceMemberOverview[],
    /** For an owner whose members are not simply added and removed. It stands where the list of members would. */
    membersSection?: ReactNode,
}) {
    return <div className="flex flex-col gap-8">
        <SpaceRooms capabilities={capabilities} spaceId={space.id} rooms={rooms} spaceMembers={members} />
        {membersSection ?? <SpaceMembers
            capability={ClientCapabilities.under(capabilities, 'removeMembers')}
            spaceId={space.id}
            members={members}
            addMembers={<AddMembersPopUp
                capabilities={capabilities}
                spaceId={space.id}
                buttonText={texts.addMembers}
                whoCanBeAdded={texts.signedInOnly}
            />}
        />}
    </div>
}

/**
 * The pop-up that adds members, shown to those who may read who can be added, with the form shown to those who may
 * add them. Those who can be added are read through the owner's `readAddableUsers`.
 */
export function AddMembersPopUp({ capabilities, spaceId, buttonText, whoCanBeAdded }: {
    capabilities: ClientCapabilities.Of<typeof chatSpaceContract, 'readAddableUsers' | 'addMembers'>,
    spaceId: number,
    buttonText: LanguageText,
    whoCanBeAdded: LanguageText,
}) {
    const addMembers = Submitter.setCapability(AddMembersSubmitter, ClientCapabilities.under(capabilities, 'addMembers'))
    const readAddableUsers = useAction(ClientCapabilities.under(capabilities, 'readAddableUsers'))
    const { sessionLoading, run } = readAddableUsers
    const read = useCallback<UserPageReader['read']>(
        paging => run({ params: { paging, spaceId } }),
        [run, spaceId],
    )
    if (!readAddableUsers.authorized) return null

    const popUpKey = `Add members in chat space ${spaceId}`
    return <AddUsersPopUp popUpKey={popUpKey} buttonText={buttonText} whoCanBeAdded={whoCanBeAdded}>
        <Form.Form
            submitter={Submitter.bind(addMembers, { params: { spaceId } })}
            defaultValues={{ userIds: [] }}
            submitButton={false}
            refreshOnSuccess
            closePopUpOnSuccess={popUpKey}
            props={{ readPage: { sessionLoading, read } }}
        />
    </AddUsersPopUp>
}

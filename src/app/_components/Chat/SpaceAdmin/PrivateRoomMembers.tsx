'use client'
import { AddRoomMembersSubmitter, RemoveRoomMembersSubmitter } from './SpaceSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'
import type { ChatSpaceMemberOverview, ChatSpaceRoomOverview } from '@/services/chat/spaces/types'

type PropTypes = {
    capabilities: ClientCapabilities.Of<typeof chatSpaceContract, 'addRoomMembers' | 'removeRoomMembers'>,
    spaceId: number,
    room: ChatSpaceRoomOverview,
    spaceMembers: ChatSpaceMemberOverview[],
}

const nameOf = (user: { firstname: string, lastname: string }) => `${user.firstname} ${user.lastname}`

export default function PrivateRoomMembers({ capabilities, spaceId, room, spaceMembers }: PropTypes) {
    const addRoomMembers = Submitter.setCapability(
        AddRoomMembersSubmitter,
        ClientCapabilities.under(capabilities, 'addRoomMembers'),
    )
    const removeRoomMembers = Submitter.setCapability(
        RemoveRoomMembersSubmitter,
        ClientCapabilities.under(capabilities, 'removeRoomMembers'),
    )
    const ofRoom = { spaceId, roomId: room.id }
    const spaceMembersNotPicked = spaceMembers.filter(
        spaceMember => !room.pickedMembers.some(pickedMember => pickedMember.id === spaceMember.id)
    )

    return (
        <div className="
            flex flex-col gap-1
            [&_form>*:last-child]:mt-0
        ">
            {room.pickedMembers.length === 0 && (
                <p className="text-base-content/80 italic text-s">Ingen er lagt til i rommet.</p>
            )}
            {room.pickedMembers.map(pickedMember => (
                <div key={pickedMember.id} className="flex flex-row items-center gap-4">
                    <span className="grow truncate">{nameOf(pickedMember)}</span>
                    <Form.Form
                        submitter={Submitter.bind(removeRoomMembers, { params: ofRoom })}
                        defaultValues={{ userIds: [pickedMember.id] }}
                        className="w-auto!"
                        submitText="Fjern"
                        submitColor="error"
                        refreshOnSuccess
                        confirmation={{
                            confirm: true,
                            text: `Fjerne ${nameOf(pickedMember)} fra rommet ${room.name}?`,
                        }}
                    />
                </div>
            ))}
            {spaceMembersNotPicked.length > 0 && (
                <Form.Form
                    submitter={Submitter.bind(addRoomMembers, { params: ofRoom })}
                    // What is picked is taken from the first of those not picked, which change once one is added.
                    key={spaceMembersNotPicked.length}
                    defaultValues={{ userIds: [spaceMembersNotPicked[0].id] }}
                    className="flex flex-row items-center gap-2 w-auto!"
                    submitText="Legg til"
                    submitColor="neutral"
                    refreshOnSuccess
                    props={{
                        options: spaceMembersNotPicked.map(spaceMember => ({
                            value: spaceMember.id,
                            label: nameOf(spaceMember),
                        })),
                    }}
                />
            )}
        </div>
    )
}

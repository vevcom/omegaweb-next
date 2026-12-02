'use client'
import {
    AddRoomMembersField,
    AddRoomMembersSubSubmitter,
    RemoveRoomMembersField,
    RemoveRoomMembersSubSubmitter,
} from './SpaceSubSubmitters'
import type { ChatSpaceMemberOverview, ChatSpaceRoomOverview } from '@/services/chat/spaces/types'

type PropTypes = {
    spaceId: number,
    room: ChatSpaceRoomOverview,
    spaceMembers: ChatSpaceMemberOverview[],
}

const nameOf = (user: { firstname: string, lastname: string }) => `${user.firstname} ${user.lastname}`

export default function PrivateRoomMembers({ spaceId, room, spaceMembers }: PropTypes) {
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
                    <RemoveRoomMembersSubSubmitter
                        params={ofRoom}
                        defaultValues={{ userIds: [pickedMember.id] }}
                        className="w-auto!"
                        submitText="Fjern"
                        submitColor="error"
                        refreshOnSuccess
                    >
                        <RemoveRoomMembersField kind="hidden" name="userIds" label="Medlem" />
                    </RemoveRoomMembersSubSubmitter>
                </div>
            ))}
            {spaceMembersNotPicked.length > 0 && (
                <AddRoomMembersSubSubmitter
                    // What is picked is taken from the first of those not picked, which change once one is added.
                    key={spaceMembersNotPicked.length}
                    params={ofRoom}
                    defaultValues={{ userIds: [spaceMembersNotPicked[0].id] }}
                    className="flex flex-row items-center gap-2 w-auto!"
                    submitText="Legg til"
                    submitColor="neutral"
                    refreshOnSuccess
                >
                    <AddRoomMembersField
                        kind="oneUser"
                        name="userIds"
                        label="Medlem av chatområdet"
                        options={spaceMembersNotPicked.map(spaceMember => ({
                            value: spaceMember.id,
                            label: nameOf(spaceMember),
                        }))}
                    />
                </AddRoomMembersSubSubmitter>
            )}
        </div>
    )
}

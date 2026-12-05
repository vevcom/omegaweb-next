'use client'
import { Form } from '@/components/Form/Declared/Form'
import type { ChatSpaceSubmitters } from './SpaceSubSubmitters'
import type { ChatSpaceMemberOverview, ChatSpaceRoomOverview } from '@/services/chat/spaces/types'
import type { Rule } from '@/services/serviceContract'

type PropTypes<EntryRule extends Rule, ImplementationParams> = {
    submitters: Form.BoundSubmitters<ChatSpaceSubmitters<EntryRule, ImplementationParams>>,
    spaceId: number,
    room: ChatSpaceRoomOverview,
    spaceMembers: ChatSpaceMemberOverview[],
}

const nameOf = (user: { firstname: string, lastname: string }) => `${user.firstname} ${user.lastname}`

export default function PrivateRoomMembers<EntryRule extends Rule, ImplementationParams>({
    submitters,
    spaceId,
    room,
    spaceMembers,
}: PropTypes<EntryRule, ImplementationParams>) {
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
                        submitter={Form.under(submitters, 'removeRoomMembers')}
                        params={ofRoom}
                        defaultValues={{ userIds: [pickedMember.id] }}
                        className="w-auto!"
                        submitText="Fjern"
                        submitColor="error"
                        refreshOnSuccess
                    />
                </div>
            ))}
            {spaceMembersNotPicked.length > 0 && (
                <Form.Form
                    submitter={Form.under(submitters, 'addRoomMembers')}
                    // What is picked is taken from the first of those not picked, which change once one is added.
                    key={spaceMembersNotPicked.length}
                    params={ofRoom}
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

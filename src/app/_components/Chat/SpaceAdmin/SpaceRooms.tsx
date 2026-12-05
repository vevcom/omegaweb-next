'use client'
import Tag from './Tag'
import PrivateRoomMembers from './PrivateRoomMembers'
import { Form } from '@/components/Form/Declared/Form'
import type { ChatSpaceSubmitters } from './SpaceSubSubmitters'
import type { ChatSpaceMemberOverview, ChatSpaceRoomOverview } from '@/services/chat/spaces/types'
import type { Rule } from '@/services/serviceContract'

type PropTypes<EntryRule extends Rule, ImplementationParams> = {
    submitters: Form.BoundSubmitters<ChatSpaceSubmitters<EntryRule, ImplementationParams>>,
    spaceId: number,
    rooms: ChatSpaceRoomOverview[],
    spaceMembers: ChatSpaceMemberOverview[],
}

export default function SpaceRooms<EntryRule extends Rule, ImplementationParams>({
    submitters,
    spaceId,
    rooms,
    spaceMembers,
}: PropTypes<EntryRule, ImplementationParams>) {
    return (
        <section className="flex flex-col gap-2">
            <h2>Rom</h2>
            {rooms.length === 0 && <p className="text-base-content/80 italic">Chatområdet har ingen rom.</p>}
            {rooms.map(room => {
                const ofRoom = { spaceId, roomId: room.id }
                return (
                    <div key={room.id} className="flex flex-col gap-2 py-2 px-4 rounded-round layer">
                        <div
                            className="
                                flex flex-row items-center gap-4
                                max-mobile:flex-col max-mobile:items-stretch
                                [&_form>*:last-child]:mt-0
                            "
                        >
                            <Form.Form
                                submitter={Form.under(submitters, 'updateRoom')}
                                params={ofRoom}
                                defaultValues={{ name: room.name }}
                                className="flex flex-row items-center gap-2 w-auto! grow"
                                submitText="Lagre"
                                submitColor="neutral"
                                refreshOnSuccess
                            />
                            {room.isPrivate && <Tag>Privat</Tag>}
                            {!room.onHomeserver && <Tag>Opprettes</Tag>}
                            <Form.Form
                                submitter={Form.under(submitters, 'destroyRoom')}
                                params={ofRoom}
                                className="w-auto!"
                                submitText="Slett"
                                submitColor="error"
                                refreshOnSuccess
                                confirmation={{
                                    confirm: true,
                                    text: `Slette rommet ${room.name}? `
                                        + 'Alle blir tatt ut av det, og meldingene blir borte.',
                                }}
                            />
                        </div>
                        {room.isPrivate && (
                            <PrivateRoomMembers
                                submitters={submitters}
                                spaceId={spaceId}
                                room={room}
                                spaceMembers={spaceMembers}
                            />
                        )}
                    </div>
                )
            })}
            <Form.Form
                submitter={Form.under(submitters, 'createRoom')}
                params={{ spaceId }}
                title="Nytt rom"
                submitText="Opprett"
                refreshOnSuccess
            />
        </section>
    )
}

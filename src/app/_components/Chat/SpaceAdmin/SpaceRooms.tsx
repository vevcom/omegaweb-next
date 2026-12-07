'use client'
import Tag from './Tag'
import PrivateRoomMembers from './PrivateRoomMembers'
import { CreateRoomSubSubmitter, DestroyRoomSubSubmitter, UpdateRoomSubSubmitter } from './SpaceSubSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'
import type { ChatSpaceMemberOverview, ChatSpaceRoomOverview } from '@/services/chat/spaces/types'

type PropTypes = {
    capabilities: Form.BoundCapabilities<
        typeof chatSpaceContract,
        'createRoom' | 'updateRoom' | 'destroyRoom' | 'addRoomMembers' | 'removeRoomMembers'
    >,
    spaceId: number,
    rooms: ChatSpaceRoomOverview[],
    spaceMembers: ChatSpaceMemberOverview[],
}

export default function SpaceRooms({ capabilities, spaceId, rooms, spaceMembers }: PropTypes) {
    const createRoom = Form.implement(CreateRoomSubSubmitter, Form.under(capabilities, 'createRoom'))
    const updateRoom = Form.implement(UpdateRoomSubSubmitter, Form.under(capabilities, 'updateRoom'))
    const destroyRoom = Form.implement(DestroyRoomSubSubmitter, Form.under(capabilities, 'destroyRoom'))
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
                                submitter={Form.bind(updateRoom, { params: ofRoom })}
                                defaultValues={{ name: room.name }}
                                className="flex flex-row items-center gap-2 w-auto! grow"
                                submitText="Lagre"
                                submitColor="neutral"
                                refreshOnSuccess
                            />
                            {room.isPrivate && <Tag>Privat</Tag>}
                            {!room.onHomeserver && <Tag>Opprettes</Tag>}
                            <Form.Form
                                submitter={Form.bind(destroyRoom, { params: ofRoom })}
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
                                capabilities={capabilities}
                                spaceId={spaceId}
                                room={room}
                                spaceMembers={spaceMembers}
                            />
                        )}
                    </div>
                )
            })}
            <Form.Form
                submitter={Form.bind(createRoom, { params: { spaceId } })}
                title="Nytt rom"
                submitText="Opprett"
                refreshOnSuccess
            />
        </section>
    )
}

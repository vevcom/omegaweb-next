'use client'
import Tag from './Tag'
import PrivateRoomMembers from './PrivateRoomMembers'
import { CreateRoomSubmitter, DestroyRoomSubmitter, UpdateRoomSubmitter } from './SpaceSubmitters'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'
import type { ChatSpaceMemberOverview, ChatSpaceRoomOverview } from '@/services/chat/spaces/types'

type PropTypes = {
    capabilities: ClientCapabilities.Of<
        typeof chatSpaceContract,
        'createRoom' | 'updateRoom' | 'destroyRoom' | 'addRoomMembers' | 'removeRoomMembers'
    >,
    spaceId: number,
    rooms: ChatSpaceRoomOverview[],
    spaceMembers: ChatSpaceMemberOverview[],
}

export default function SpaceRooms({ capabilities, spaceId, rooms, spaceMembers }: PropTypes) {
    const pickText = usePickText()
    const createRoom = Submitter.setCapability(CreateRoomSubmitter, ClientCapabilities.under(capabilities, 'createRoom'))
    const updateRoom = Submitter.setCapability(UpdateRoomSubmitter, ClientCapabilities.under(capabilities, 'updateRoom'))
    const destroyRoom = Submitter.setCapability(DestroyRoomSubmitter, ClientCapabilities.under(capabilities, 'destroyRoom'))
    return (
        <section className="flex flex-col gap-2">
            <h2>{pickText(texts.rooms)}</h2>
            {rooms.length === 0 && <p className="text-base-content/80 italic">{pickText(texts.noRooms)}</p>}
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
                                submitter={Submitter.bind(updateRoom, { params: ofRoom })}
                                defaultValues={{ name: room.name }}
                                className="flex flex-row items-center gap-2 w-auto! grow"
                                submitText={texts.save}
                                submitColor="neutral"
                                refreshOnSuccess
                            />
                            {room.isPrivate && <Tag>{texts.private}</Tag>}
                            {!room.onHomeserver && <Tag>{texts.beingCreated}</Tag>}
                            <Form.Form
                                submitter={Submitter.bind(destroyRoom, { params: ofRoom })}
                                className="w-auto!"
                                submitText={texts.delete}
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
                submitter={Submitter.bind(createRoom, { params: { spaceId } })}
                title={texts.newRoom}
                submitText={texts.create}
                refreshOnSuccess
            />
        </section>
    )
}

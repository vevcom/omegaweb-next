'use client'
import Tag from './Tag'
import PrivateRoomMembers from './PrivateRoomMembers'
import {
    CreateRoomField,
    CreateRoomSubSubmitter,
    DestroyRoomSubSubmitter,
    UpdateRoomField,
    UpdateRoomSubSubmitter,
} from './SpaceSubSubmitters'
import type { ChatSpaceMemberOverview, ChatSpaceRoomOverview } from '@/services/chat/spaces/types'

type PropTypes = {
    spaceId: number,
    rooms: ChatSpaceRoomOverview[],
    spaceMembers: ChatSpaceMemberOverview[],
}

export default function SpaceRooms({ spaceId, rooms, spaceMembers }: PropTypes) {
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
                            <UpdateRoomSubSubmitter
                                params={ofRoom}
                                defaultValues={{ name: room.name }}
                                className="flex flex-row items-center gap-2 w-auto! grow"
                                submitText="Lagre"
                                submitColor="neutral"
                                refreshOnSuccess
                            >
                                <UpdateRoomField kind="string" name="name" label="Navn" />
                            </UpdateRoomSubSubmitter>
                            {room.isPrivate && <Tag>Privat</Tag>}
                            {!room.onHomeserver && <Tag>Opprettes</Tag>}
                            <DestroyRoomSubSubmitter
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
                            <PrivateRoomMembers spaceId={spaceId} room={room} spaceMembers={spaceMembers} />
                        )}
                    </div>
                )
            })}
            <CreateRoomSubSubmitter
                params={{ spaceId }}
                title="Nytt rom"
                submitText="Opprett"
                refreshOnSuccess
            >
                <CreateRoomField kind="string" name="name" label="Navn" />
                <CreateRoomField kind="boolean" slider name="isPrivate" label="Privat, bare for dem som legges til" />
            </CreateRoomSubSubmitter>
        </section>
    )
}

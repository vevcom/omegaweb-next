'use client'
import { Form } from '@/components/Form/Declared/Form'
import { SelectNumber } from '@/components/UI/Select'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import { z } from 'zod'

const userIdsSchema = z.number().array()

const roomMemberKinds = {
    ...Form.kinds,
    oneUser: Form.defineKind<{ writes: number[], props: { options: { value: number, label: string }[] } }>(
        [],
        ({ label, field, options }) => <SelectNumber
            label={label}
            value={hasShapeOf(userIdsSchema, field.value) ? field.value[0] : undefined}
            options={options}
            onChange={userId => field.set([userId])}
            onBlur={field.leave}
        />,
    ),
}

export const [SpaceNameSubSubmitter, SpaceNameField] = Form.SubSubmitter({ subContract: chatSpaceNameContract.update })

export const [CreateRoomSubSubmitter, CreateRoomField] = Form.SubSubmitter({ subContract: chatSpaceContract.createRoom })

export const [UpdateRoomSubSubmitter, UpdateRoomField] = Form.SubSubmitter({ subContract: chatSpaceContract.updateRoom })

export const [DestroyRoomSubSubmitter] = Form.SubSubmitter({ subContract: chatSpaceContract.destroyRoom })

export const [AddRoomMembersSubSubmitter, AddRoomMembersField] = Form.SubSubmitter({
    subContract: chatSpaceContract.addRoomMembers,
    kinds: roomMemberKinds,
})

export const [RemoveRoomMembersSubSubmitter, RemoveRoomMembersField] = Form.SubSubmitter({
    subContract: chatSpaceContract.removeRoomMembers,
})

export const [AddMembersSubSubmitter, AddMembersField] = Form.SubSubmitter({ subContract: chatSpaceContract.addMembers })

export const [RemoveMembersSubSubmitter, RemoveMembersField] = Form.SubSubmitter({
    subContract: chatSpaceContract.removeMembers,
})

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
        // A select given no value shows what was picked last.
        { uncontrolled: true },
    ),
}

export const { Submitter: SpaceNameSubSubmitter, Field: SpaceNameField } = Form.SubSubmitter({
    subContract: chatSpaceNameContract.update,
})

export const { Submitter: CreateRoomSubSubmitter, Field: CreateRoomField } = Form.SubSubmitter({
    subContract: chatSpaceContract.createRoom,
})

export const { Submitter: UpdateRoomSubSubmitter, Field: UpdateRoomField } = Form.SubSubmitter({
    subContract: chatSpaceContract.updateRoom,
})

export const { Submitter: DestroyRoomSubSubmitter } = Form.SubSubmitter({ subContract: chatSpaceContract.destroyRoom })

export const { Submitter: AddRoomMembersSubSubmitter, Field: AddRoomMembersField } = Form.SubSubmitter({
    subContract: chatSpaceContract.addRoomMembers,
    kinds: roomMemberKinds,
})

export const { Submitter: RemoveRoomMembersSubSubmitter, Field: RemoveRoomMembersField } = Form.SubSubmitter({
    subContract: chatSpaceContract.removeRoomMembers,
})

export const { Submitter: AddMembersSubSubmitter, Field: AddMembersField } = Form.SubSubmitter({
    subContract: chatSpaceContract.addMembers,
})

export const { Submitter: RemoveMembersSubSubmitter, Field: RemoveMembersField } = Form.SubSubmitter({
    subContract: chatSpaceContract.removeMembers,
})

'use client'
import { Form } from '@/components/Form/Declared/Form'
import { SelectString } from '@/components/UI/Select'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import { useEffect } from 'react'
import { z } from 'zod'
import type { ComponentProps } from 'react'

const userIdsSchema = z.number().array()

type OneUserSpec = { writes: number[], props: { options: { value: number, label: string }[] } }

type OneUserProps = ComponentProps<Parameters<typeof Form.defineKind.controlled<OneUserSpec>>[1]>

export const roomMemberKinds = {
    ...Form.kinds,
    oneUser: Form.defineKind.controlled<OneUserSpec>([], OneUserInput),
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

export const {
    Submitter: AddMembersSubSubmitter,
    Field: AddMembersField,
    Values: AddMembersValues,
} = Form.SubSubmitter({
    subContract: chatSpaceContract.addMembers,
})

export const { Submitter: RemoveMembersSubSubmitter, Field: RemoveMembersField } = Form.SubSubmitter({
    subContract: chatSpaceContract.removeMembers,
})

/**
 * The select is given positions, as the select kind's is, so it is always given a value. A browser
 * shows the first option when no option has the value, so that is written.
 */
function OneUserInput({ label, field, options }: OneUserProps) {
    const held = hasShapeOf(userIdsSchema, field.value) ? field.value[0] : undefined
    const position = options.findIndex(option => option.value === held)
    const first = options.at(0)
    useEffect(() => {
        if (position < 0 && first) field.setShown([first.value])
    }, [field, position, first])

    return <SelectString
        label={label}
        value={String(position)}
        options={options.map((option, index) => ({ value: String(index), label: option.label }))}
        onChange={picked => field.set([options[Number(picked)].value])}
        onBlur={field.leave}
    />
}

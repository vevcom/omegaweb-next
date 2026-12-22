'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SelectString } from '@/components/UI/Select'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import { useLayoutEffect } from 'react'
import { z } from 'zod'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { ComponentProps } from 'react'

const userIdsSchema = z.number().array()

type OneUserSpec = { writes: number[], props: { options: { value: number, label: string }[] } }

type OneUserProps = ComponentProps<Parameters<typeof Form.defineKind.controlled<OneUserSpec>>[1]>

export const roomMemberKinds = {
    ...Form.kinds,
    oneUser: Form.defineKind.controlled<OneUserSpec>([], OneUserInput),
}

export const SpaceNameSubmitter = Submitter.fromContract(
    { entry: chatSpaceNameContract.update },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const CreateRoomSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.createRoom },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="boolean" slider name="isPrivate" label="Privat, bare for dem som legges til" />
    </>,
)

export const UpdateRoomSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.updateRoom },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

export const DestroyRoomSubmitter = Submitter.fromContract({ entry: chatSpaceContract.destroyRoom })

export const AddRoomMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.addRoomMembers, kinds: roomMemberKinds },
    ({ Field }) => ({ options }: AddRoomMembersProps) => (
        <Field kind="oneUser" name="userIds" label="Medlem av chatområdet" options={options} />
    ),
)

export const RemoveRoomMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.removeRoomMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label="Medlem" />,
)

export const AddMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.addMembers },
    ({ Field, Values }) => ({ readPage }: AddMembersProps) => (readPage ? <>
        <Values of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton>
                Legg til {userIds.length} bruker(e)
            </Form.SubmitButton>}
        </Values>
        <Field kind="users" name="userIds" label="Nye medlemmer" readPage={readPage} />
    </> : <Field kind="hidden" name="userIds" label="Medlem" />),
)

export const RemoveMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.removeMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label="Medlem" />,
)

/**
 * Given a reader, the users to add are picked among those it reads; given none, the form adds the user its
 * default values hold.
 */
type AddMembersProps = { readPage: UserPageReader | null }

/** The members of the space who are not in the room, to pick the one to add among. */
type AddRoomMembersProps = { options: { value: number, label: string }[] }

/**
 * The select is given positions, as the select kind's is, so it is always given a value. A browser
 * shows the first option when no option has the value, so that is written.
 */
function OneUserInput({ label, field, options }: OneUserProps) {
    const held = hasShapeOf(userIdsSchema, field.value) ? field.value[0] : undefined
    const position = options.findIndex(option => option.value === held)
    const first = options.at(0)
    useLayoutEffect(() => {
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

'use client'
import { Form } from '@/components/Form/Declared/Form'
import { SelectString } from '@/components/UI/Select'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import { useEffect } from 'react'
import { z } from 'zod'
import type { ImplementedCapabilities } from '@/hooks/useCapability'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { Rule } from '@/services/serviceContract'
import type { ComponentProps } from 'react'

const userIdsSchema = z.number().array()

type OneUserSpec = { writes: number[], props: { options: { value: number, label: string }[] } }

type OneUserProps = ComponentProps<Parameters<typeof Form.defineKind.controlled<OneUserSpec>>[1]>

export const roomMemberKinds = {
    ...Form.kinds,
    oneUser: Form.defineKind.controlled<OneUserSpec>([], OneUserInput),
}

const SpaceNameSubSubmitter = Form.NewSubSubmitter(
    { subContract: chatSpaceNameContract.update },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

const CreateRoomSubSubmitter = Form.NewSubSubmitter(
    { subContract: chatSpaceContract.createRoom },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="boolean" slider name="isPrivate" label="Privat, bare for dem som legges til" />
    </>,
)

const UpdateRoomSubSubmitter = Form.NewSubSubmitter(
    { subContract: chatSpaceContract.updateRoom },
    ({ Field }) => <Field kind="string" name="name" label="Navn" />,
)

const DestroyRoomSubSubmitter = Form.NewSubSubmitter({ subContract: chatSpaceContract.destroyRoom })

const AddRoomMembersSubSubmitter = Form.NewSubSubmitter(
    { subContract: chatSpaceContract.addRoomMembers, kinds: roomMemberKinds },
    ({ Field }) => ({ options }: AddRoomMembersProps) => (
        <Field kind="oneUser" name="userIds" label="Medlem av chatområdet" options={options} />
    ),
)

const RemoveRoomMembersSubSubmitter = Form.NewSubSubmitter(
    { subContract: chatSpaceContract.removeRoomMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label="Medlem" />,
)

const AddMembersSubSubmitter = Form.NewSubSubmitter(
    { subContract: chatSpaceContract.addMembers },
    ({ Field, Values }) => ({ readPage }: AddMembersProps) => (readPage ? <>
        <Values of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton>
                Legg til {userIds.length} bruker(e)
            </Form.SubmitButton>}
        </Values>
        <Field kind="users" name="userIds" label="Nye medlemmer" readPage={readPage} />
    </> : <Field kind="hidden" name="userIds" label="Medlem" />),
)

const RemoveMembersSubSubmitter = Form.NewSubSubmitter(
    { subContract: chatSpaceContract.removeMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label="Medlem" />,
)

/**
 * The submitters of a space's rooms and members, from the capabilities of an owner's implementation of
 * `chatSpaceContract`, in their shape: those of its entries that are forms.
 */
export function implementChatSpaceSubmitters<EntryRule extends Rule, ImplementationParams = never>(
    capabilities: ChatSpaceCapabilities<EntryRule, ImplementationParams>,
): ChatSpaceSubmitters<EntryRule, ImplementationParams> {
    const addMembers = AddMembersSubSubmitter.implement(capabilities.addMembers)
    const removeMembers = RemoveMembersSubSubmitter.implement(capabilities.removeMembers)
    const createRoom = CreateRoomSubSubmitter.implement(capabilities.createRoom)
    const updateRoom = UpdateRoomSubSubmitter.implement(capabilities.updateRoom)
    const destroyRoom = DestroyRoomSubSubmitter.implement(capabilities.destroyRoom)
    const addRoomMembers = AddRoomMembersSubSubmitter.implement(capabilities.addRoomMembers)
    const removeRoomMembers = RemoveRoomMembersSubSubmitter.implement(capabilities.removeRoomMembers)
    return { addMembers, removeMembers, createRoom, updateRoom, destroyRoom, addRoomMembers, removeRoomMembers }
}

/** The submitter of a space's name, from the capabilities of an owner's implementation of `chatSpaceNameContract`. */
export function implementChatSpaceNameSubmitters<EntryRule extends Rule, ImplementationParams = never>(
    capabilities: ImplementedCapabilities<typeof chatSpaceNameContract, 'update', EntryRule, ImplementationParams>,
): ChatSpaceNameSubmitters<EntryRule, ImplementationParams> {
    const update = SpaceNameSubSubmitter.implement(capabilities.update)
    return { update }
}

/** The capabilities of an owner's implementation of `chatSpaceContract`, as `defineCapabilities` gives them on its key. */
export type ChatSpaceCapabilities<EntryRule extends Rule, ImplementationParams> = ImplementedCapabilities<
    typeof chatSpaceContract,
    | 'readAddableUsers'
    | 'addMembers'
    | 'removeMembers'
    | 'createRoom'
    | 'updateRoom'
    | 'destroyRoom'
    | 'addRoomMembers'
    | 'removeRoomMembers',
    EntryRule,
    ImplementationParams
>

export type ChatSpaceSubmitters<EntryRule extends Rule, ImplementationParams> = {
    addMembers: Form.ImplementedSubmitter<
        typeof chatSpaceContract.addMembers,
        EntryRule,
        ImplementationParams,
        never,
        AddMembersProps
    >,
    removeMembers: Form.ImplementedSubmitter<typeof chatSpaceContract.removeMembers, EntryRule, ImplementationParams>,
    createRoom: Form.ImplementedSubmitter<typeof chatSpaceContract.createRoom, EntryRule, ImplementationParams>,
    updateRoom: Form.ImplementedSubmitter<typeof chatSpaceContract.updateRoom, EntryRule, ImplementationParams>,
    destroyRoom: Form.ImplementedSubmitter<typeof chatSpaceContract.destroyRoom, EntryRule, ImplementationParams>,
    addRoomMembers: Form.ImplementedSubmitter<
        typeof chatSpaceContract.addRoomMembers,
        EntryRule,
        ImplementationParams,
        never,
        AddRoomMembersProps
    >,
    removeRoomMembers: Form.ImplementedSubmitter<
        typeof chatSpaceContract.removeRoomMembers,
        EntryRule,
        ImplementationParams
    >,
}

export type ChatSpaceNameSubmitters<EntryRule extends Rule, ImplementationParams> = {
    update: Form.ImplementedSubmitter<typeof chatSpaceNameContract.update, EntryRule, ImplementationParams>,
}

/**
 * Given a reader, the users to add are picked among those it reads; given none, the form adds the user its
 * default values hold.
 */
export type AddMembersProps = { readPage: UserPageReader | null }

/** The members of the space who are not in the room, to pick the one to add among. */
export type AddRoomMembersProps = { options: { value: number, label: string }[] }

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

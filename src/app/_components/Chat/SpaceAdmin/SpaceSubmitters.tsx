'use client'
import { Form } from '@/components/Form/Form'
import { onePickedKind } from '@/components/FormKinds/OnePickedKind'
import { Submitter } from '@/components/Submitter/Submitter'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import type { UserPageReader } from '@/contexts/paging/UserPaging'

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

export const DestroyRoomSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.destroyRoom },
    () => ({ roomName }: { roomName: string }) => <>
        <Form.SubmitButton.Icon.Delete
            label={`Slett rommet ${roomName}`}
            confirmation={`Slette rommet ${roomName}? Alle blir tatt ut av det, og meldingene blir borte.`}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)

export const AddRoomMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.addRoomMembers, kinds: { ...Form.kinds, onePicked: onePickedKind } },
    ({ Field }) => ({ options }: AddRoomMembersProps) => (
        <Field kind="onePicked" name="userIds" label="Medlem av chatområdet" options={options} />
    ),
)

export const RemoveRoomMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.removeRoomMembers },
    ({ Field }) => ({ name, roomName }: { name: string, roomName: string }) => <>
        <Field kind="hidden" name="userIds" label="Medlem" />
        <Form.SubmitButton.Icon.Unlink
            label={`Fjern ${name} fra rommet ${roomName}`}
            confirmation={`Fjerne ${name} fra rommet ${roomName}?`}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)

export const AddMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.addMembers },
    ({ Field, Values }) => ({ readPage }: AddMembersProps) => (readPage ? <>
        <Values of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton.Styled>
                Legg til {userIds.length} bruker(e)
            </Form.SubmitButton.Styled>}
        </Values>
        <Field kind="users" name="userIds" label="Nye medlemmer" readPage={readPage} />
    </> : <Field kind="hidden" name="userIds" label="Medlem" />),
)

export const RemoveMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.removeMembers },
    ({ Field }) => ({ name }: { name: string }) => <>
        <Field kind="hidden" name="userIds" label="Medlem" />
        <Form.SubmitButton.Icon.Unlink
            label={`Fjern ${name} fra chatområdet`}
            confirmation={`Fjerne ${name} fra chatområdet og rommene i det?`}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)

/**
 * Given a reader, the users to add are picked among those it reads; given none, the form adds the user its
 * default values hold.
 */
type AddMembersProps = { readPage: UserPageReader | null }

/** The members of the space who are not in the room, to pick the one to add among. */
type AddRoomMembersProps = { options: { value: number, label: string }[] }

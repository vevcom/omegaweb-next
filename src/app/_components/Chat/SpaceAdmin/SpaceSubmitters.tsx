'use client'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { onePickedKind } from '@/components/FormKinds/OnePickedKind'
import { Submitter } from '@/components/Submitter/Submitter'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import type { UserPageReader } from '@/contexts/paging/UserPaging'

export const SpaceNameSubmitter = Submitter.fromContract(
    { entry: chatSpaceNameContract.update },
    ({ Field }) => <Field kind="string" name="name" label={texts.name} />,
)

export const CreateRoomSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.createRoom },
    ({ Field }) => <>
        <Field kind="string" name="name" label={texts.name} />
        <Field kind="boolean" slider name="isPrivate" label={texts.isPrivate} />
    </>,
)

export const UpdateRoomSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.updateRoom },
    ({ Field }) => <Field kind="string" name="name" label={texts.name} />,
)

export const DestroyRoomSubmitter = Submitter.fromContract({ entry: chatSpaceContract.destroyRoom })

export const AddRoomMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.addRoomMembers, kinds: { ...Form.kinds, onePicked: onePickedKind } },
    ({ Field }) => ({ options }: AddRoomMembersProps) => (
        <Field kind="onePicked" name="userIds" label={texts.memberOfSpace} options={options} />
    ),
)

export const RemoveRoomMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.removeRoomMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label={texts.member} />,
)

export const AddMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.addMembers },
    ({ Field, Values }) => ({ readPage }: AddMembersProps) => (readPage ? <>
        <Values of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton>
                {texts.addUsers(userIds.length)}
            </Form.SubmitButton>}
        </Values>
        <Field kind="users" name="userIds" label={texts.newMembers} readPage={readPage} />
    </> : <Field kind="hidden" name="userIds" label={texts.member} />),
)

export const RemoveMembersSubmitter = Submitter.fromContract(
    { entry: chatSpaceContract.removeMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label={texts.member} />,
)

/**
 * Given a reader, the users to add are picked among those it reads; given none, the form adds the user its
 * default values hold.
 */
type AddMembersProps = { readPage: UserPageReader | null }

/** The members of the space who are not in the room, to pick the one to add among. */
type AddRoomMembersProps = { options: { value: number, label: string }[] }

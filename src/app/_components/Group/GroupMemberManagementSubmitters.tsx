'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { groupMemberManagementContract } from '@/services/groups/subservice/contract'
import type { UserPageReader } from '@/contexts/paging/UserPaging'

export const AddGroupMembersSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.addMembers },
    ({ Field, Step, Values }) => ({ order, readPage, onAdded }: AddGroupMembersProps) => <>
        {onAdded && <Step afterSave={onAdded} />}
        <Values of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton>
                Legg til {userIds.length} bruker(e) i orden {order}
            </Form.SubmitButton>}
        </Values>
        <Field kind="users" name="userIds" label="Nye medlemmer" readPage={readPage} />
    </>,
)

export const RemoveGroupMembersSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.removeMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label="Medlem" />,
)

export const SetGroupMemberAdminSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.setMemberAdmin },
    ({ Field }) => <>
        <Field kind="hidden" name="userId" label="Medlem" />
        <Field kind="hidden" name="admin" label="Administrator" />
    </>,
)

export const SetGroupMemberTitleSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.setMemberTitle },
    ({ Field }) => <>
        <Field kind="hidden" name="userId" label="Medlem" />
        <Field kind="string" name="title" label="Tittel" className="w-[12rem]" errorRoom={false} />
        <Form.SubmitButton className="w-[5.5rem]!">Lagre</Form.SubmitButton>
    </>,
)

export const DestroyGroupMembershipSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.destroyMembership },
    ({ Field }) => <Field kind="hidden" name="userId" label="Medlem" />,
)

/** The order the users are added at, which the button names, and what the user list reads its users with. */
type AddGroupMembersProps = {
    order: number,
    readPage: UserPageReader | undefined,
    onAdded?: () => void,
}

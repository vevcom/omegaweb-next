'use client'
import { Form } from '@/components/Form/Declared/Form'
import { groupMemberManagementContract } from '@/services/groups/subservice/contract'
import type { UserPageReader } from '@/contexts/paging/UserPaging'

export const AddGroupMembersSubSubmitter = Form.SubSubmitter(
    { subContract: groupMemberManagementContract.addMembers },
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

export const RemoveGroupMembersSubSubmitter = Form.SubSubmitter(
    { subContract: groupMemberManagementContract.removeMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label="Medlem" />,
)

export const SetGroupMemberAdminSubSubmitter = Form.SubSubmitter(
    { subContract: groupMemberManagementContract.setMemberAdmin },
    ({ Field }) => <>
        <Field kind="hidden" name="userId" label="Medlem" />
        <Field kind="hidden" name="admin" label="Administrator" />
    </>,
)

export const SetGroupMemberTitleSubSubmitter = Form.SubSubmitter(
    { subContract: groupMemberManagementContract.setMemberTitle },
    ({ Field }) => <>
        <Field kind="hidden" name="userId" label="Medlem" />
        <Field kind="string" name="title" label="Tittel" className="w-[12rem]" errorRoom={false} />
        <Form.SubmitButton className="w-[5.5rem]!">Lagre</Form.SubmitButton>
    </>,
)

export const DestroyGroupMembershipSubSubmitter = Form.SubSubmitter(
    { subContract: groupMemberManagementContract.destroyMembership },
    ({ Field }) => <Field kind="hidden" name="userId" label="Medlem" />,
)

/** The order the users are added at, which the button names, and what the user list reads its users with. */
type AddGroupMembersProps = {
    order: number,
    readPage: UserPageReader | undefined,
    onAdded?: () => void,
}

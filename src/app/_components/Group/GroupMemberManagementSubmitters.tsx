'use client'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { groupMemberManagementContract } from '@/services/groups/subservice/contract'
import type { UserPageReader } from '@/contexts/paging/UserPaging'

export const AddGroupMembersSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.addMembers },
    ({ Field, Step, Values }) => ({ order, readPage, onAdded }: AddGroupMembersProps) => <>
        {onAdded && <Step afterSave={onAdded} />}
        <Values of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton>
                {texts.addUsers(userIds.length, order)}
            </Form.SubmitButton>}
        </Values>
        <Field kind="users" name="userIds" label={texts.newMembers} readPage={readPage} />
    </>,
)

export const RemoveGroupMembersSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.removeMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label={texts.member} />,
)

export const SetGroupMemberAdminSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.setMemberAdmin },
    ({ Field }) => <>
        <Field kind="hidden" name="userId" label={texts.member} />
        <Field kind="hidden" name="admin" label={texts.administrator} />
    </>,
)

export const SetGroupMemberTitleSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.setMemberTitle },
    ({ Field }) => <>
        <Field kind="hidden" name="userId" label={texts.member} />
        <Field kind="string" name="title" label={texts.title} className="w-[12rem]" errorRoom={false} />
        <Form.SubmitButton className="w-[5.5rem]!">{texts.save}</Form.SubmitButton>
    </>,
)

export const DestroyGroupMembershipSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.destroyMembership },
    ({ Field }) => <Field kind="hidden" name="userId" label={texts.member} />,
)

/** The order the users are added at, which the button names, and what the user list reads its users with. */
type AddGroupMembersProps = {
    order: number,
    readPage: UserPageReader | undefined,
    onAdded?: () => void,
}

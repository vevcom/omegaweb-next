'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { groupMemberManagementContract } from '@/services/groups/subservice/contract'
import type { UserPageReader } from '@/contexts/paging/UserPaging'

export const AddGroupMembersSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.addMembers },
    ({ Field, Step, Values }) => ({ order, readPage, onAdded }: AddGroupMembersProps) => <>
        {onAdded && <Step afterSave={onAdded} />}
        <Values of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton.Styled>
                Legg til {userIds.length} bruker(e) i orden {order}
            </Form.SubmitButton.Styled>}
        </Values>
        <Field kind="users" name="userIds" label="Nye medlemmer" readPage={readPage} />
    </>,
)

export const RemoveGroupMembersSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.removeMembers },
    ({ Field }) => ({ name, confirmation }: MemberOutProps) => <>
        <Field kind="hidden" name="userIds" label="Medlem" />
        <Form.SubmitButton.Icon.Deactivate
            label={`Fjern ${name} fra gruppen, medlemskapet blir stående som inaktivt`}
            confirmation={confirmation}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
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
        <Form.SubmitButton.Styled className="w-[5.5rem]!">Lagre</Form.SubmitButton.Styled>
    </>,
)

export const DestroyGroupMembershipSubmitter = Submitter.fromContract(
    { entry: groupMemberManagementContract.destroyMembership },
    ({ Field }) => ({ name, confirmation }: MemberOutProps) => <>
        <Field kind="hidden" name="userId" label="Medlem" />
        <Form.SubmitButton.Icon.Delete
            label={`Slett medlemskapet til ${name} for godt`}
            confirmation={confirmation}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)

/** The member the button stands at, and what it asks. */
type MemberOutProps = { name: string, confirmation: string }

/** The order the users are added at, which the button names, and what the user list reads its users with. */
type AddGroupMembersProps = {
    order: number,
    readPage: UserPageReader | undefined,
    onAdded?: () => void,
}

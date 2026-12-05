'use client'
import { Form } from '@/components/Form/Declared/Form'
import { groupMemberManagementContract } from '@/services/groups/contract'
import type { ImplementedCapabilities } from '@/hooks/useCapability'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { Rule } from '@/services/serviceContract'

const AddGroupMembersSubSubmitter = Form.NewSubSubmitter(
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

const RemoveGroupMembersSubSubmitter = Form.NewSubSubmitter(
    { subContract: groupMemberManagementContract.removeMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label="Medlem" />,
)

const SetGroupMemberAdminSubSubmitter = Form.NewSubSubmitter(
    { subContract: groupMemberManagementContract.setMemberAdmin },
    ({ Field }) => <>
        <Field kind="hidden" name="userId" label="Medlem" />
        <Field kind="hidden" name="admin" label="Administrator" />
    </>,
)

const SetGroupMemberTitleSubSubmitter = Form.NewSubSubmitter(
    { subContract: groupMemberManagementContract.setMemberTitle },
    ({ Field }) => <>
        <Field kind="hidden" name="userId" label="Medlem" />
        <Field kind="string" name="title" label="Tittel" className="w-[12rem]" errorRoom={false} />
        <Form.SubmitButton className="w-[5.5rem]!">Lagre</Form.SubmitButton>
    </>,
)

const DestroyGroupMembershipSubSubmitter = Form.NewSubSubmitter(
    { subContract: groupMemberManagementContract.destroyMembership },
    ({ Field }) => <Field kind="hidden" name="userId" label="Medlem" />,
)

/** The submitters of a group type's member management, from the capabilities of its `members`. */
export function implementGroupMemberSubmitters<EntryRule extends Rule, ImplementationParams = never>(
    capabilities: ImplementedCapabilities<
        typeof groupMemberManagementContract,
        MemberManagementKey,
        EntryRule,
        ImplementationParams
    >,
): GroupMemberSubmitters<EntryRule, ImplementationParams> {
    const addMembers = AddGroupMembersSubSubmitter.implement(capabilities.addMembers)
    const removeMembers = RemoveGroupMembersSubSubmitter.implement(capabilities.removeMembers)
    const setMemberAdmin = SetGroupMemberAdminSubSubmitter.implement(capabilities.setMemberAdmin)
    const setMemberTitle = SetGroupMemberTitleSubSubmitter.implement(capabilities.setMemberTitle)
    const destroyMembership = DestroyGroupMembershipSubSubmitter.implement(capabilities.destroyMembership)
    return { addMembers, removeMembers, setMemberAdmin, setMemberTitle, destroyMembership }
}

/**
 * Those of a group type whose members' titles and admins are not set by hand, as a study programme's, whose
 * memberships follow Feide: it adds, removes and deletes memberships.
 */
export function implementGroupMembershipSubmitters<EntryRule extends Rule, ImplementationParams = never>(
    capabilities: ImplementedCapabilities<
        typeof groupMemberManagementContract,
        MembershipKey,
        EntryRule,
        ImplementationParams
    >,
): GroupMembershipSubmitters<EntryRule, ImplementationParams> {
    const addMembers = AddGroupMembersSubSubmitter.implement(capabilities.addMembers)
    const removeMembers = RemoveGroupMembersSubSubmitter.implement(capabilities.removeMembers)
    const destroyMembership = DestroyGroupMembershipSubSubmitter.implement(capabilities.destroyMembership)
    return { addMembers, removeMembers, destroyMembership }
}

export type GroupMemberSubmitters<EntryRule extends Rule, ImplementationParams> =
    & GroupMembershipSubmitters<EntryRule, ImplementationParams>
    & {
        setMemberAdmin: Form.ImplementedSubmitter<
            typeof groupMemberManagementContract.setMemberAdmin,
            EntryRule,
            ImplementationParams
        >,
        setMemberTitle: Form.ImplementedSubmitter<
            typeof groupMemberManagementContract.setMemberTitle,
            EntryRule,
            ImplementationParams
        >,
    }

export type GroupMembershipSubmitters<EntryRule extends Rule, ImplementationParams> = {
    addMembers: Form.ImplementedSubmitter<
        typeof groupMemberManagementContract.addMembers,
        EntryRule,
        ImplementationParams,
        never,
        AddGroupMembersProps
    >,
    removeMembers: Form.ImplementedSubmitter<
        typeof groupMemberManagementContract.removeMembers,
        EntryRule,
        ImplementationParams
    >,
    destroyMembership: Form.ImplementedSubmitter<
        typeof groupMemberManagementContract.destroyMembership,
        EntryRule,
        ImplementationParams
    >,
}

/** The order the users are added at, which the button names, and what the user list reads its users with. */
export type AddGroupMembersProps = {
    order: number,
    readPage: UserPageReader | undefined,
    onAdded?: () => void,
}

type MemberManagementKey = MembershipKey | 'setMemberAdmin' | 'setMemberTitle'

type MembershipKey = 'addMembers' | 'removeMembers' | 'destroyMembership'

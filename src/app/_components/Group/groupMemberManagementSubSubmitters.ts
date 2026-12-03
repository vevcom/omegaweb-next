'use client'
import { Form } from '@/components/Form/Declared/Form'
import { groupMemberManagementContract } from '@/services/groups/contract'

export const {
    Submitter: AddGroupMembersSubSubmitter,
    Field: AddGroupMembersField,
    Values: AddGroupMembersValues,
    Step: AddGroupMembersStep,
    Allowed: AddGroupMembersAllowed,
    Editable: AddGroupMembersEditable,
} = Form.SubSubmitter({ subContract: groupMemberManagementContract.addMembers })

export const { Submitter: RemoveGroupMembersSubSubmitter, Field: RemoveGroupMembersField } = Form.SubSubmitter({
    subContract: groupMemberManagementContract.removeMembers,
})

export const { Submitter: SetGroupMemberAdminSubSubmitter, Field: SetGroupMemberAdminField } = Form.SubSubmitter({
    subContract: groupMemberManagementContract.setMemberAdmin,
})

export const { Submitter: SetGroupMemberTitleSubSubmitter, Field: SetGroupMemberTitleField } = Form.SubSubmitter({
    subContract: groupMemberManagementContract.setMemberTitle,
})

export const { Submitter: DestroyGroupMembershipSubSubmitter, Field: DestroyGroupMembershipField } = Form.SubSubmitter({
    subContract: groupMemberManagementContract.destroyMembership,
})

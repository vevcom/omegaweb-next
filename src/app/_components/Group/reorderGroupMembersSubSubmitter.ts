'use client'
import { Form } from '@/components/Form/Declared/Form'
import { groupMembersOrderContract } from '@/services/groups/contract'

export const { Submitter: ReorderGroupMembersSubSubmitter, Field: ReorderGroupMembersField } = Form.SubSubmitter({
    subContract: groupMembersOrderContract.reorderMembers,
    revertToDefaultsOnError: true,
})

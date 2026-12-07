'use client'
import { boundRevueSubGroupMembers, RevueSubGroupMembers } from '@/app/(revue)/_components/ManageRevueSubGroupMembers'
import { Form } from '@/components/Form/Declared/BoundForm'
import { AddGroupMembersSubSubmitter } from '@/components/Group/GroupMemberManagementSubmitters'
import type { ManageRevueSubGroupMembersProps } from '@/app/(revue)/_components/ManageRevueSubGroupMembers'

export default function ManageMembersInEditMode(props: ManageRevueSubGroupMembersProps) {
    const capabilities = boundRevueSubGroupMembers(props)
    return <Form.Editable submitter={Form.implement(AddGroupMembersSubSubmitter, Form.under(capabilities, 'addMembers'))}>
        <section className="flex flex-col gap-6">
            <h2 className="font-secondary text-xl">Administrer medlemmer</h2>
            <RevueSubGroupMembers {...props} capabilities={capabilities} />
        </section>
    </Form.Editable>
}

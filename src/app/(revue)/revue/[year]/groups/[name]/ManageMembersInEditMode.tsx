'use client'
import {
    boundRevueSubGroupMemberSubmitters,
    RevueSubGroupMembers,
} from '@/app/(revue)/_components/ManageRevueSubGroupMembers'
import { Form } from '@/components/Form/Declared/Form'
import type { ManageRevueSubGroupMembersProps } from '@/app/(revue)/_components/ManageRevueSubGroupMembers'

export default function ManageMembersInEditMode(props: ManageRevueSubGroupMembersProps) {
    const submitters = boundRevueSubGroupMemberSubmitters(props)
    return <Form.Editable submitter={Form.under(submitters, 'addMembers')}>
        <section className="flex flex-col gap-6">
            <h2 className="font-secondary text-xl">Administrer medlemmer</h2>
            <RevueSubGroupMembers {...props} submitters={submitters} />
        </section>
    </Form.Editable>
}

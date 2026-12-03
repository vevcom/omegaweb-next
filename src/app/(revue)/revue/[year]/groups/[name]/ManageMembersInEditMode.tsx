'use client'
import { RevueSubGroupMembers } from '@/app/(revue)/_components/ManageRevueSubGroupMembers'
import { RevueSubGroupMemberManagementSubmitters } from '@/app/(revue)/_components/revueSubGroupManageGroupMembers'
import { AddGroupMembersEditable } from '@/components/Group/groupMemberManagementSubSubmitters'
import type { ComponentProps } from 'react'

export default function ManageMembersInEditMode(props: ComponentProps<typeof RevueSubGroupMembers>) {
    return <RevueSubGroupMemberManagementSubmitters authorizerData={{ groupId: props.groupId, pensioned: props.pensioned }}>
        <AddGroupMembersEditable>
            <section className="flex flex-col gap-6">
                <h2 className="font-secondary text-xl">Administrer medlemmer</h2>
                <RevueSubGroupMembers {...props} />
            </section>
        </AddGroupMembersEditable>
    </RevueSubGroupMemberManagementSubmitters>
}

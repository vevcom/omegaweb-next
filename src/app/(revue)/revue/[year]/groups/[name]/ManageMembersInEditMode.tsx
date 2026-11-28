'use client'
import { boundRevueSubGroupMembers } from '@/app/(revue)/_components/ManageRevueSubGroupMembers'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { AddGroupMembersSubmitter } from '@/components/Group/GroupMemberManagementSubmitters'
import type { ReactNode } from 'react'

type PropTypes = {
    groupId: number,
    pensioned: boolean,
    children: ReactNode,
}

/** The member tools it is given, in edit mode, to those who may add members to the sub group. */
export default function ManageMembersInEditMode({ groupId, pensioned, children }: PropTypes) {
    return <Form.Editable submitter={Submitter.setCapability(
        AddGroupMembersSubmitter,
        ClientCapabilities.under(boundRevueSubGroupMembers({ groupId, pensioned }), 'addMembers'),
    )}>
        <section className="flex flex-col gap-6">
            <h2 className="font-secondary text-xl">Administrer medlemmer</h2>
            {children}
        </section>
    </Form.Editable>
}

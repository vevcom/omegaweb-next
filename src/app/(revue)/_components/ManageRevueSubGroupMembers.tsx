'use client'
import useAction from '@/hooks/useAction'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import { ManageGroupMembers } from '@/components/Group/ManageGroupMembers'
import { useCallback } from 'react'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'
import type { ManageGroupMembersOrder } from '@/components/Group/ManageGroupMembers'
import type { UserPageReader } from '@/contexts/paging/UserPaging'
import type { groupMemberManagementContract } from '@/services/groups/subservice/contract'

export type ManageRevueSubGroupMembersProps = {
    groupId: number,
    pensioned: boolean,
    groupOrder: number,
    orders: ManageGroupMembersOrder[],
    allowed: AllowedCapabilitiesJsObject<
        'removeMembers' | 'setMemberAdmin' | 'setMemberTitle' | 'destroyMembership' | 'reorderMembers'
    >,
}

/**
 * A sub group's members to add, title, make admin, order, remove and delete, each as far as the viewer may. The
 * group's own order lists the active ones until the inactive are asked for, since those are its members in the
 * revue it stands in. Those who may read the sub group's addable users add among everyone who is not archived.
 */
export default function ManageRevueSubGroupMembers(props: ManageRevueSubGroupMembersProps) {
    return <RevueSubGroupMembers {...props} capabilities={boundRevueSubGroupMembers(props)} />
}

/** The same, given the sub group's capabilities of its member management, which a page also gates more by. */
export function RevueSubGroupMembers({ groupId, pensioned, groupOrder, orders, allowed, capabilities }:
    & ManageRevueSubGroupMembersProps
    & { capabilities: Form.BoundCapabilities<typeof groupMemberManagementContract> }) {
    const readAddableUsers = useAction(revueSubGroupCapabilities.readAddableUsers, { authorizerData: { groupId } })
    const { sessionLoading, run } = readAddableUsers
    const read = useCallback<UserPageReader['read']>(
        paging => run({ params: { paging, groupId } }),
        [run, groupId],
    )

    return <ManageGroupMembers
        capabilities={capabilities}
        reorder={allowed.reorderMembers.authorized
            ? Form.bind(revueSubGroupCapabilities.reorderMembers, { authorizerData: { groupId, pensioned } })
            : undefined}
        allowed={allowed}
        groupId={groupId}
        groupOrder={groupOrder}
        orders={orders}
        readAddableUsers={readAddableUsers.authorized ? { sessionLoading, read } : undefined}
        hidesInactiveByDefault
    />
}

/** The sub group's capabilities of its member management, bound with what each rule needs of the group. */
export function boundRevueSubGroupMembers({ groupId, pensioned }: { groupId: number, pensioned: boolean }) {
    const group = { groupId, pensioned }
    return Form.bind(revueSubGroupCapabilities.members, {
        authorizerData: {
            addMembers: group,
            removeMembers: group,
            setMemberAdmin: group,
            setMemberTitle: group,
            destroyMembership: group,
        },
    })
}

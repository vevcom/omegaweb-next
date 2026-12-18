'use client'
import { RevueSubGroupReorderMembersSubmitter } from './revueSubGroupMembersOrderSubmitter'
import { RevueSubGroupManagedMembers, RevueSubGroupMemberManagementSubmitters } from './revueSubGroupManageGroupMembers'
import useAction from '@/hooks/useAction'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { useCallback } from 'react'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'
import type { ManageGroupMembersOrder } from '@/components/Group/ManageGroupMembers'
import type { UserPageReader } from '@/contexts/paging/UserPaging'

type PropTypes = {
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
export default function ManageRevueSubGroupMembers(props: PropTypes) {
    return <RevueSubGroupMemberManagementSubmitters authorizerData={{ groupId: props.groupId, pensioned: props.pensioned }}>
        <RevueSubGroupMembers {...props} />
    </RevueSubGroupMemberManagementSubmitters>
}

/** The same, inside the sub group's submitters of its member management, which a page places around more. */
export function RevueSubGroupMembers({ groupId, pensioned, groupOrder, orders, allowed }: PropTypes) {
    const group = { groupId, pensioned }
    const readAddableUsers = useAction(revueSubGroupCapabilities.readAddableUsers, { authorizerData: { groupId } })
    const { sessionLoading, run } = readAddableUsers
    const read = useCallback<UserPageReader['read']>(
        paging => run({ params: { paging, groupId } }),
        [run, groupId],
    )

    return <RevueSubGroupReorderMembersSubmitter authorizerData={group}>
        <RevueSubGroupManagedMembers
            allowed={allowed}
            groupId={groupId}
            groupOrder={groupOrder}
            orders={orders}
            readAddableUsers={readAddableUsers.authorized ? { sessionLoading, read } : undefined}
            reordersMembers={allowed.reorderMembers.authorized}
            hidesInactiveByDefault
        />
    </RevueSubGroupReorderMembersSubmitter>
}

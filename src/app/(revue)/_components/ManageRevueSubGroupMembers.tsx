'use client'
import { RevueSubGroupReorderMembersSubmitter } from './revueSubGroupMembersOrderSubmitter'
import ManageGroupMembers from '@/components/Group/ManageGroupMembers'
import useAuthorizer from '@/hooks/useAuthorizer'
import {
    addRevueSubGroupMembersAction,
    destroyRevueSubGroupMembershipAction,
    readRevueSubGroupAddableUsersAction,
    removeRevueSubGroupMembersAction,
    setRevueSubGroupMemberAdminAction,
    setRevueSubGroupMemberTitleAction,
} from '@/services/groups/revueSubGroups/actions'
import { revueSubGroupAuth } from '@/services/groups/revueSubGroups/auth'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import type { ManageGroupMembersOrder } from '@/components/Group/ManageGroupMembers'

type PropTypes = {
    groupId: number,
    groupOrder: number,
    orders: ManageGroupMembersOrder[],
}

/**
 * A sub group's members to add, title, make admin, order, remove and delete, each as far as the viewer may. The
 * group's own order lists the active ones until the inactive are asked for, since those are its members in the
 * revue it stands in.
 */
export default function ManageRevueSubGroupMembers({ groupId, groupOrder, orders }: PropTypes) {
    const canAddMembers = useAuthorizer({ authorizer: revueSubGroupAuth.addMembers.data({ groupId }) })
    const canReadAddableUsers = useAuthorizer({ authorizer: revueSubGroupAuth.readAddableUsers.data({ groupId }) })
    const canRemoveMembers = useAuthorizer({ authorizer: revueSubGroupAuth.removeMembers.data({ groupId }) })
    const canSetMemberAdmin = useAuthorizer({ authorizer: revueSubGroupAuth.setMemberAdmin.data({ groupId }) })
    const canSetMemberTitle = useAuthorizer({ authorizer: revueSubGroupAuth.setMemberTitle.data({ groupId }) })
    const canReorderMembers = useAuthorizer({
        capability: revueSubGroupCapabilities.reorderMembers,
        authorizerData: { groupId },
    })
    const canDestroyMembership = useAuthorizer({ authorizer: revueSubGroupAuth.destroyMembership.data({ groupId }) })

    return <RevueSubGroupReorderMembersSubmitter authorizerData={{ groupId }}>
        <ManageGroupMembers
            groupId={groupId}
            groupOrder={groupOrder}
            orders={orders}
            addMembersAction={canAddMembers.authorized ? addRevueSubGroupMembersAction : undefined}
            readAddableUsers={canReadAddableUsers.authorized ? readRevueSubGroupAddableUsersAction : undefined}
            removeMembersAction={canRemoveMembers.authorized ? removeRevueSubGroupMembersAction : undefined}
            setMemberAdminAction={canSetMemberAdmin.authorized ? setRevueSubGroupMemberAdminAction : undefined}
            setMemberTitleAction={canSetMemberTitle.authorized ? setRevueSubGroupMemberTitleAction : undefined}
            reordersMembers={canReorderMembers.authorized}
            destroyMembershipAction={canDestroyMembership.authorized ? destroyRevueSubGroupMembershipAction : undefined}
            hidesInactiveByDefault
        />
    </RevueSubGroupReorderMembersSubmitter>
}

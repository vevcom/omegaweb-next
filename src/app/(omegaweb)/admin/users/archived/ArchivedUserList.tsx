'use client'
import UserList from '@/components/User/UserList/UserList'
import UnarchiveUserForm from '@/components/User/UserList/UnarchiveUserForm'
import type { ExpandedGroupsOfAllTypes } from '@/services/groups/types'

/**
 * The archived users, each with the form that lets them back in. The list is given the form here
 * and does not import it, since the user list is part of the form's own kinds.
 */
export default function ArchivedUserList({ groups }: { groups: ExpandedGroupsOfAllTypes }) {
    return (
        <UserList
            partition="archived"
            onRowClick={null}
            displayForUser={user => <UnarchiveUserForm userId={user.id} />}
            groups={groups}
        />
    )
}

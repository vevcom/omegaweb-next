'use client'
import UserList from '@/components/User/UserList/UserList'
import UnarchiveUserForm from '@/components/User/UserList/UnarchiveUserForm'

/**
 * The archived users, each with the form that lets them back in. The list is given the form here
 * and does not import it, since the user list is part of the form's own kinds.
 */
export default function ArchivedUserList() {
    return (
        <UserList partition="archived" onRowClick={null} displayForUser={user => <UnarchiveUserForm userId={user.id} />} />
    )
}

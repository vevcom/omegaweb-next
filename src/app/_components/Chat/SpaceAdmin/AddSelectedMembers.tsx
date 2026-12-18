'use client'
import { AddMembersField, AddMembersSubSubmitter } from './SpaceSubSubmitters'
import { UsersSelectionContext } from '@/contexts/UsersSelection'
import { useContext } from 'react'
import type { PopUpKeyType } from '@/contexts/PopUp'

/** The form that adds the users picked in `AddUsersPopUp` to the space as members. */
export default function AddSelectedMembers({ spaceId, popUpKey }: { spaceId: number, popUpKey: PopUpKeyType }) {
    const selectedUsers = useContext(UsersSelectionContext)?.users ?? []
    if (selectedUsers.length === 0) return null

    return <AddMembersSubSubmitter
        params={{ spaceId }}
        defaultValues={{ userIds: selectedUsers.map(user => user.id) }}
        submitText={`Legg til ${selectedUsers.length} bruker(e)`}
        refreshOnSuccess
        closePopUpOnSuccess={popUpKey}
    >
        <AddMembersField kind="hidden" name="userIds" label="Brukere" />
    </AddMembersSubSubmitter>
}

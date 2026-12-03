'use client'
import { UnarchiveUserStep, UnarchiveUserSubmitter } from './unarchiveUserSubmitters'
import { UserPagingContext } from '@/contexts/paging/UserPaging'
import { useContext } from 'react'

/**
 * Lets an archived user back in, and reloads the list it sits in.
 */
export default function UnarchiveUserForm({ userId }: { userId: number }) {
    const userPaging = useContext(UserPagingContext)

    return (
        <UnarchiveUserSubmitter
            params={{ id: userId }}
            submitText="Åpne igjen"
            submitColor="neutral"
            confirmation={{ confirm: true, text: 'Brukeren kan da logge inn igjen.' }}
        >
            <UnarchiveUserStep afterSave={() => {
                void userPaging?.refetch()
            }} />
        </UnarchiveUserSubmitter>
    )
}

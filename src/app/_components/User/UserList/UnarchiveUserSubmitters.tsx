'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { UserPagingContext } from '@/contexts/paging/UserPaging'
import { useContext } from 'react'

const unarchiveUserConfig = { capability: userCapabilities.unarchive }

export const UnarchiveUserSubmitter = Submitter.fromCapability(
    unarchiveUserConfig,
    members => <RefetchUserList members={members} />,
)

/** Reloads the list the form sits in once a user is let back in. */
function RefetchUserList({ members: { Step } }: Pick<Submitter.BodyOf<typeof unarchiveUserConfig>, 'members'>) {
    const userPaging = useContext(UserPagingContext)
    return <Step afterSave={() => {
        void userPaging?.refetch()
    }} />
}

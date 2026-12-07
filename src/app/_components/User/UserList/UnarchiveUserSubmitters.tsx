'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { UserPagingContext } from '@/contexts/paging/UserPaging'
import { useContext } from 'react'

const unarchiveUserConfig = { capability: userCapabilities.unarchive }

export const UnarchiveUserSubmitter = Form.Submitter(
    unarchiveUserConfig,
    members => <RefetchUserList members={members} />,
)

/** Reloads the list the form sits in once a user is let back in. */
function RefetchUserList({ members: { Step } }: Pick<Form.BodyOf<typeof unarchiveUserConfig>, 'members'>) {
    const userPaging = useContext(UserPagingContext)
    return <Step afterSave={() => {
        void userPaging?.refetch()
    }} />
}

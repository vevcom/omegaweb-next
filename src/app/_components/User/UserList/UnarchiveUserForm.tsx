'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { UserPagingContext } from '@/contexts/paging/UserPaging'
import { useContext } from 'react'

const unarchiveUserConfig = { capability: userCapabilities.unarchive }

const UnarchiveUserSubmitter = Submitter.fromCapability(
    unarchiveUserConfig,
    members => <RefetchUserList members={members} />,
)

/**
 * Lets an archived user back in, and reloads the list it sits in.
 */
export default function UnarchiveUserForm({ userId }: { userId: number }) {
    return (
        <Form.Form
            submitter={Submitter.bind(UnarchiveUserSubmitter, { params: { id: userId } })}
            submitText="Åpne igjen"
            submitColor="neutral"
            confirmation={{ confirm: true, text: 'Brukeren kan da logge inn igjen.' }}
        />
    )
}

/** Reloads the list the form sits in once a user is let back in. */
function RefetchUserList({ members: { Step } }: Pick<Submitter.BodyOf<typeof unarchiveUserConfig>, 'members'>) {
    const userPaging = useContext(UserPagingContext)
    return <Step afterSave={() => {
        void userPaging?.refetch()
    }} />
}

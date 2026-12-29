'use client'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Paging } from '@/components/Paging/Paging'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { UserPaging } from '@/contexts/paging/UserPaging'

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
            submitText={texts.reopen}
            submitColor="neutral"
            // The list makes every button in its rows a small square, for an icon.
            buttonClassName="w-fit! px-0! whitespace-nowrap"
            confirmation={{ confirm: true, text: 'Brukeren kan da logge inn igjen.' }}
        />
    )
}

/** Reloads the list the form sits in once a user is let back in. */
function RefetchUserList({ members: { Step } }: Pick<Submitter.BodyOf<typeof unarchiveUserConfig>, 'members'>) {
    const refetch = Paging.useRefetch(UserPaging)
    return <Step afterSave={() => {
        void refetch()
    }} />
}

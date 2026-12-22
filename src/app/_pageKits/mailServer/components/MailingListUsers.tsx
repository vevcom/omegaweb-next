'use client'
import { CreateMailingListUserRelationOfMailingListSubmitter, SetMailingListUsersSubmitter } from './MailRelationSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { UserName } from '@/components/User/UserList/UserPicker'
import type { VisibilityMatrix } from '@/services/visibility/types'

/**
 * The users directly on a mailing list. A mail server admin sets them whole, and whoever the rule of adding a
 * user lets, an owner of the list or a mail server admin, puts themself on it.
 */
export default function MailingListUsers({ mailingListId, users, owners, viewerId }: {
    mailingListId: number,
    users: UserName[],
    owners: VisibilityMatrix,
    viewerId: number | undefined,
}) {
    const viewerIsOnList = users.some(user => user.id === viewerId)

    return <>
        <Form.Form
            submitter={Submitter.bind(SetMailingListUsersSubmitter, { params: { mailingListId } })}
            defaultValues={{ userIds: users.map(user => user.id) }}
            title="Brukere på listen"
            submitText="Lagre"
            saveBar
            refreshOnSuccess
            className="flex-[1_1_100%]"
            props={{ known: users }}
        />

        {viewerId !== undefined && !viewerIsOnList && <Form.Form
            submitter={Submitter.bind(CreateMailingListUserRelationOfMailingListSubmitter, {
                authorizerData: { listVisibility: owners, userId: viewerId },
            })}
            defaultValues={{ mailingListId, userId: viewerId }}
            submitText="Sett meg på listen"
            refreshOnSuccess
        />}
    </>
}

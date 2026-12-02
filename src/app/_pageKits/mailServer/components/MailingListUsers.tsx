'use client'
import {
    CreateMailingListUserRelationField,
    CreateMailingListUserRelationSubmitter,
    SetMailingListUsersField,
    SetMailingListUsersSubmitter,
} from './mailRelationSubmitters'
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
        <SetMailingListUsersSubmitter
            params={{ mailingListId }}
            defaultValues={{ userIds: users.map(user => user.id) }}
            title="Brukere på listen"
            submitText="Lagre"
            saveBar
            refreshOnSuccess
            className="flex-[1_1_100%]"
        >
            <SetMailingListUsersField kind="users" name="userIds" label="Direkte på listen" known={users} />
        </SetMailingListUsersSubmitter>

        {viewerId !== undefined && !viewerIsOnList && <CreateMailingListUserRelationSubmitter
            authorizerData={{ listVisibility: owners, userId: viewerId }}
            defaultValues={{ mailingListId, userId: viewerId }}
            submitText="Sett meg på listen"
            refreshOnSuccess
        >
            <CreateMailingListUserRelationField kind="hidden" name="mailingListId" label="E-postliste" />
            <CreateMailingListUserRelationField kind="hidden" name="userId" label="Bruker" />
        </CreateMailingListUserRelationSubmitter>}
    </>
}

'use client'
import {
    AddMembersField,
    AddMembersSubSubmitter,
    RemoveMembersField,
    RemoveMembersSubSubmitter,
} from './SpaceSubSubmitters'

/** Takes one member out of the space, and so out of its rooms. */
export function RemoveMember({ spaceId, userId, name }: { spaceId: number, userId: number, name: string }) {
    return <RemoveMembersSubSubmitter
        params={{ spaceId }}
        defaultValues={{ userIds: [userId] }}
        className="w-auto!"
        submitText="Fjern"
        submitColor="error"
        refreshOnSuccess
        confirmation={{ confirm: true, text: `Fjerne ${name} fra chatområdet og rommene i det?` }}
    >
        <RemoveMembersField kind="hidden" name="userIds" label="Medlem" />
    </RemoveMembersSubSubmitter>
}

/** Adds one user to the space. */
export function AddMember({ spaceId, userId }: { spaceId: number, userId: number }) {
    return <AddMembersSubSubmitter
        params={{ spaceId }}
        defaultValues={{ userIds: [userId] }}
        className="w-auto!"
        submitText="Legg til"
        submitColor="neutral"
        refreshOnSuccess
    >
        <AddMembersField kind="hidden" name="userIds" label="Medlem" />
    </AddMembersSubSubmitter>
}

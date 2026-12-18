'use client'
import {
    StudyProgrammeAddMembersSubmitter,
    StudyProgrammeRemoveMembersSubmitter,
} from './studyProgrammeMembershipSubmitters'
import {
    AddGroupMembersField,
    AddGroupMembersSubSubmitter,
    RemoveGroupMembersField,
    RemoveGroupMembersSubSubmitter,
} from '@/components/Group/groupMemberManagementSubSubmitters'
import { SelectNumber } from '@/components/UI/Select'
import { useState } from 'react'

export type StudyProgrammeOption = {
    id: number,
    groupId: number,
    name: string,
    code: string,
}

type PropTypes = {
    userId: number,
    /** Every study programme there is - what the user may be put into. */
    studyProgrammes: StudyProgrammeOption[],
    /**
     * The user's active study programme memberships, each with the order it sits in.
     *
     * The order is needed to remove one: study programmes follow omega automatically, so the group
     * moves on at an increment while the membership stays in the order it was granted. Removing
     * without saying which order would address the group's current one, where there is nothing.
     */
    memberships: { groupId: number, order: number }[],
}

/**
 * Puts a user on a study programme or takes them off it by hand.
 *
 * Membership normally follows what Feide reports, but Feide is not the whole truth - a user may be
 * on a programme it does not know about. Removing one sticks: Feide only ever adds a programme the
 * first time it reports it, so it will not undo this at the next login.
 */
export default function ManageUserStudyProgrammes({
    userId,
    studyProgrammes,
    memberships,
}: PropTypes) {
    const memberOf = memberships.flatMap(membership => {
        const programme = studyProgrammes.find(option => option.groupId === membership.groupId)
        return programme ? [{ ...programme, order: membership.order }] : []
    })
    const memberOfGroupIds = new Set(memberships.map(membership => membership.groupId))
    const available = studyProgrammes.filter(programme => !memberOfGroupIds.has(programme.groupId))

    return (
        <div className="flex flex-col gap-2">
            <h2>Studieprogram</h2>

            {memberOf.length === 0 ? (
                <p className="text-base-content/80 italic">Brukeren står ikke på noe studieprogram.</p>
            ) : (
                <div className="flex flex-col gap-1">
                    {memberOf.map(programme => (
                        <div
                            className="flex items-center justify-between gap-4 py-2 px-4 rounded-round layer"
                            key={`${programme.id}-${programme.order}`}
                        >
                            <span>{programme.name} ({programme.code})</span>
                            <RemoveStudyProgrammeMembershipForm userId={userId} programme={programme} />
                        </div>
                    ))}
                </div>
            )}

            {available.length > 0 && (
                <AddStudyProgrammeMembershipForm userId={userId} available={available} />
            )}
        </div>
    )
}

function RemoveStudyProgrammeMembershipForm({ userId, programme }: {
    userId: number,
    programme: StudyProgrammeOption & { order: number },
}) {
    return <StudyProgrammeRemoveMembersSubmitter authorizerData={{ groupId: programme.groupId }}>
        <RemoveGroupMembersSubSubmitter
            params={{ groupId: programme.groupId, order: programme.order }}
            defaultValues={{ userIds: [userId] }}
            className="
                w-auto!
                [&_p:empty]:min-h-0! [&_p:empty]:m-0!
                [&>*:last-child]:mt-0!
            "
            submitText="Fjern"
            submitColor="error"
            refreshOnSuccess
            confirmation={{
                confirm: true,
                text: `Fjerne brukeren fra ${programme.name}? `
                    + 'Medlemskapet blir satt inaktivt, og Feide legger det ikke til igjen.',
            }}
        >
            <RemoveGroupMembersField kind="hidden" name="userIds" label="Bruker" />
        </RemoveGroupMembersSubSubmitter>
    </StudyProgrammeRemoveMembersSubmitter>
}

/** The study programme is what the form is sent to, so picking another makes the form anew for it. */
function AddStudyProgrammeMembershipForm({ userId, available }: {
    userId: number,
    available: StudyProgrammeOption[],
}) {
    const [groupIdToAdd, setGroupIdToAdd] = useState(available[0].groupId)

    return <StudyProgrammeAddMembersSubmitter authorizerData={{ groupId: groupIdToAdd }}>
        <AddGroupMembersSubSubmitter
            params={{ groupId: groupIdToAdd }}
            defaultValues={{ userIds: [userId] }}
            className="max-w-[30rem]!"
            submitText="Legg til"
            refreshOnSuccess
        >
            <AddGroupMembersField kind="hidden" name="userIds" label="Bruker" />
            <SelectNumber
                name="studyProgramme"
                label="Legg til studieprogram"
                value={groupIdToAdd}
                onChange={setGroupIdToAdd}
                options={available.map(programme => ({
                    value: programme.groupId,
                    label: `${programme.name} (${programme.code})`,
                    key: `${programme.id}`,
                }))}
            />
        </AddGroupMembersSubSubmitter>
    </StudyProgrammeAddMembersSubmitter>
}

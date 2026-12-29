'use client'
import { texts } from './texts'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { SelectNumber } from '@/components/UI/Select'
import type { StudyProgrammeOption } from './ManageUserStudyProgrammes'

/** Puts the user on the study programme picked in it, which is what the form is sent to. */
export const StudyProgrammeAddMembersSubmitter = Submitter.fromCapability(
    { capability: studyProgrammeCapabilities.members.addMembers },
    ({ Field }) => ({ available, groupId, pick }: AddStudyProgrammeMembershipProps) => <>
        <Field kind="hidden" name="userIds" label={texts.user} />
        <SelectNumber
            name="studyProgramme"
            label={texts.addStudyProgramme}
            value={groupId}
            onChange={pick}
            options={available.map(programme => ({
                value: programme.groupId,
                label: `${programme.name} (${programme.code})`,
                key: `${programme.id}`,
            }))}
        />
    </>,
)

export const StudyProgrammeRemoveMembersSubmitter = Submitter.fromCapability(
    { capability: studyProgrammeCapabilities.members.removeMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label={texts.user} />,
)

type AddStudyProgrammeMembershipProps = {
    available: StudyProgrammeOption[],
    groupId: number,
    pick: (groupId: number) => void,
}

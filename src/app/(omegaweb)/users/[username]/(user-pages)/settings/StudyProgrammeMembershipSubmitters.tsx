'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import { SelectNumber } from '@/components/UI/Select'
import type { StudyProgrammeOption } from './ManageUserStudyProgrammes'

/** Puts the user on the study programme picked in it, which is what the form is sent to. */
export const StudyProgrammeAddMembersSubmitter = Form.NewSubmitter(
    { capability: studyProgrammeCapabilities.members.addMembers },
    ({ Field }) => ({ available, groupId, pick }: AddStudyProgrammeMembershipProps) => <>
        <Field kind="hidden" name="userIds" label="Bruker" />
        <SelectNumber
            name="studyProgramme"
            label="Legg til studieprogram"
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

export const StudyProgrammeRemoveMembersSubmitter = Form.NewSubmitter(
    { capability: studyProgrammeCapabilities.members.removeMembers },
    ({ Field }) => <Field kind="hidden" name="userIds" label="Bruker" />,
)

type AddStudyProgrammeMembershipProps = {
    available: StudyProgrammeOption[],
    groupId: number,
    pick: (groupId: number) => void,
}

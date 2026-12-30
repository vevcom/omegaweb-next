'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SelectNumber } from '@/components/UI/Select'
import type { StudyProgrammeOption } from './ManageUserStudyProgrammes'

/** Puts the user on the study programme picked in it, which is what the form is sent to. */
export const StudyProgrammeAddMembersSubmitter = Submitter.fromCapability(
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

export const StudyProgrammeRemoveMembersSubmitter = Submitter.fromCapability(
    { capability: studyProgrammeCapabilities.members.removeMembers },
    ({ Field }) => ({ programmeName }: { programmeName: string }) => <>
        <Field kind="hidden" name="userIds" label="Bruker" />
        <Form.SubmitButton.Icon.Deactivate
            label={`Fjern brukeren fra ${programmeName}, medlemskapet blir stående som inaktivt`}
            confirmation={
                `Fjerne brukeren fra ${programmeName}? `
                + 'Medlemskapet blir satt inaktivt, og Feide legger det ikke til igjen.'
            }
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)

type AddStudyProgrammeMembershipProps = {
    available: StudyProgrammeOption[],
    groupId: number,
    pick: (groupId: number) => void,
}

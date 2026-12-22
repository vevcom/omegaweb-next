'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { CLASS_LEVEL_ORDERING, ClassLevelConfig } from '@/services/groups/constants'
import type { ReactNode } from 'react'

const classLevelOptions = [
    { value: null, label: 'Ikke satt' },
    ...CLASS_LEVEL_ORDERING.map(level => ({ value: level, label: ClassLevelConfig[level].name })),
]

export const CreateStudyProgrammeSubmitter = Submitter.fromCapability(
    { capability: studyProgrammeCapabilities.create },
    members => <StudyProgrammeFields members={members} />,
)

export const UpdateStudyProgrammeSubmitter = Submitter.fromCapability(
    { capability: studyProgrammeCapabilities.update },
    members => <StudyProgrammeFields members={members} />,
)

function StudyProgrammeFields({ members: { Field } }: { members: StudyProgrammeMembers }) {
    return <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="code" label="Kode" />
        <Field kind="string" name="instituteCode" label="Instituttkode" />
        <Field kind="select" name="classLevel" label="Startklasse" options={classLevelOptions} />
        <Field kind="number" name="yearsLength" label="Studiets lengde" />
        <Field kind="boolean" name="partOfOmega" label="Del av Omega" />
    </>
}

// Written out by use, since the `Field` of any form fits one typed by another's, also without these names.
type StudyProgrammeMembers = {
    Field: & ((props: { kind: 'string', name: 'name' | 'code' | 'instituteCode', label: string }) => ReactNode)
        & ((props: { kind: 'select', name: 'classLevel', label: string, options: typeof classLevelOptions }) => ReactNode)
        & ((props: { kind: 'number', name: 'yearsLength', label: string }) => ReactNode)
        & ((props: { kind: 'boolean', name: 'partOfOmega', label: string }) => ReactNode),
}

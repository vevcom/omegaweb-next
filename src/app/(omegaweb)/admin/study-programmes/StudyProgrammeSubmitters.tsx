'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { CLASS_LEVEL_ORDERING, ClassLevelConfig } from '@/services/groups/constants'

const classLevelOptions = [
    { value: null, label: 'Ikke satt' },
    ...CLASS_LEVEL_ORDERING.map(level => ({ value: level, label: ClassLevelConfig[level].name })),
]

export const CreateStudyProgrammeSubmitter = Submitter.fromCapability(
    { capability: studyProgrammeCapabilities.create },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="code" label="Kode" />
        <Field kind="string" name="instituteCode" label="Instituttkode" />
        <Field kind="select" name="classLevel" label="Startklasse" options={classLevelOptions} />
        <Field kind="number" name="yearsLength" label="Studiets lengde" />
        <Field kind="boolean" name="partOfOmega" label="Del av Omega" />
    </>,
)

export const UpdateStudyProgrammeSubmitter = Submitter.fromCapability(
    { capability: studyProgrammeCapabilities.update },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="string" name="code" label="Kode" />
        <Field kind="string" name="instituteCode" label="Instituttkode" />
        <Field kind="select" name="classLevel" label="Startklasse" options={classLevelOptions} />
        <Field kind="number" name="yearsLength" label="Studiets lengde" />
        <Field kind="boolean" name="partOfOmega" label="Del av Omega" />
    </>,
)

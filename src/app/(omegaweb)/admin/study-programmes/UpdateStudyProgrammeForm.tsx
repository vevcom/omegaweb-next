import {
    CreateStudyProgrammeField,
    CreateStudyProgrammeSubmitter,
    UpdateStudyProgrammeField,
    UpdateStudyProgrammeSubmitter,
} from './studyProgrammeSubmitters'
import { CLASS_LEVEL_ORDERING, ClassLevelConfig } from '@/services/groups/constants'
import type { StudyProgramme } from '@/prisma-generated-pn-types'

const classLevelOptions = [
    { value: null, label: 'Ikke satt' },
    ...CLASS_LEVEL_ORDERING.map(level => ({ value: level, label: ClassLevelConfig[level].name })),
]

export default function UpdateStudyProgrammeForm({
    studyProgramme,
}: {
    studyProgramme?: StudyProgramme
}) {
    if (studyProgramme === undefined) {
        return (
            <CreateStudyProgrammeSubmitter title="Legg til studieprogram" submitText="Legg til">
                <CreateStudyProgrammeField kind="string" name="name" label="Navn" />
                <CreateStudyProgrammeField kind="string" name="code" label="Kode" />
                <CreateStudyProgrammeField kind="string" name="instituteCode" label="Instituttkode" />
                <CreateStudyProgrammeField kind="select" name="classLevel" label="Startklasse" options={classLevelOptions} />
                <CreateStudyProgrammeField kind="number" name="yearsLength" label="Studiets lengde" />
                <CreateStudyProgrammeField kind="boolean" name="partOfOmega" label="Del av Omega" />
            </CreateStudyProgrammeSubmitter>
        )
    }

    return (
        <UpdateStudyProgrammeSubmitter
            params={{ id: studyProgramme.id }}
            defaultValues={{
                name: studyProgramme.name,
                code: studyProgramme.code,
                instituteCode: studyProgramme.instituteCode ?? '',
                classLevel: studyProgramme.classLevel,
                yearsLength: studyProgramme.yearsLength,
                partOfOmega: studyProgramme.partOfOmega,
            }}
            title="Oppdater studieprogram"
            submitText="Oppdater"
        >
            <UpdateStudyProgrammeField kind="string" name="name" label="Navn" />
            <UpdateStudyProgrammeField kind="string" name="code" label="Kode" />
            <UpdateStudyProgrammeField kind="string" name="instituteCode" label="Instituttkode" />
            <UpdateStudyProgrammeField kind="select" name="classLevel" label="Startklasse" options={classLevelOptions} />
            <UpdateStudyProgrammeField kind="number" name="yearsLength" label="Studiets lengde" />
            <UpdateStudyProgrammeField kind="boolean" name="partOfOmega" label="Del av Omega" />
        </UpdateStudyProgrammeSubmitter>
    )
}

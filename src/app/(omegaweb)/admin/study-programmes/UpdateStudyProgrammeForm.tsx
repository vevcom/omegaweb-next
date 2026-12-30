import { CreateStudyProgrammeSubmitter, UpdateStudyProgrammeSubmitter } from './StudyProgrammeSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { StudyProgramme } from '@/prisma-generated-pn-types'

export default function UpdateStudyProgrammeForm({
    studyProgramme,
}: {
    studyProgramme?: StudyProgramme
}) {
    if (studyProgramme === undefined) {
        return (
            <Form.Form
                submitter={CreateStudyProgrammeSubmitter}
                title="Legg til studieprogram"
                closePopUpOnSuccess="CreateStudyProgramme"
                submitText="Legg til"
                refreshOnSuccess
            />
        )
    }

    return (
        <Form.Form
            submitter={Submitter.bind(UpdateStudyProgrammeSubmitter, { params: { id: studyProgramme.id } })}
            defaultValues={{
                name: studyProgramme.name,
                code: studyProgramme.code,
                instituteCode: studyProgramme.instituteCode ?? '',
                classLevel: studyProgramme.classLevel,
                yearsLength: studyProgramme.yearsLength,
                partOfOmega: studyProgramme.partOfOmega,
            }}
            title="Oppdater studieprogram"
            closePopUpOnSuccess={`UpdateStudyProgramme${studyProgramme.id}`}
            submitText="Oppdater"
            refreshOnSuccess
        />
    )
}

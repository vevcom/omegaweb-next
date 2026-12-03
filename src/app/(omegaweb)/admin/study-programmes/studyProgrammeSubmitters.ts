'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const {
    Submitter: CreateStudyProgrammeSubmitter,
    Field: CreateStudyProgrammeField,
    Allowed: CreateStudyProgrammeAllowed,
} = Form.Submitter({
    capability: studyProgrammeCapabilities.create,
})

export const {
    Submitter: UpdateStudyProgrammeSubmitter,
    Field: UpdateStudyProgrammeField,
    Allowed: UpdateStudyProgrammeAllowed,
} = Form.Submitter({
    capability: studyProgrammeCapabilities.update,
})

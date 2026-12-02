'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const { Submitter: CreateStudyProgrammeSubmitter, Field: CreateStudyProgrammeField } = Form.Submitter({
    capability: studyProgrammeCapabilities.create,
})

export const { Submitter: UpdateStudyProgrammeSubmitter, Field: UpdateStudyProgrammeField } = Form.Submitter({
    capability: studyProgrammeCapabilities.update,
})

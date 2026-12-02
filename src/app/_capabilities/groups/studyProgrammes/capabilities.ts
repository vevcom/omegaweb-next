import { createStudyProgrammeAction, updateStudyProgrammeAction } from './actions'
import { studyProgrammeContract } from '@/services/groups/studyProgrammes/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const studyProgrammeCapabilities = defineCapabilities(studyProgrammeContract, {
    create: createStudyProgrammeAction,
    update: updateStudyProgrammeAction,
})

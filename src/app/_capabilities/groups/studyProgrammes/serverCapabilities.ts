import '@ow-server-only'
import { studyProgrammeCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { studyProgrammeOperations } from '@/services/groups/studyProgrammes/operations'

export const studyProgrammeServerCapabilities = ServerCapabilities.from(studyProgrammeCapabilities, {
    ...studyProgrammeOperations,
    groupType: studyProgrammeOperations,
})

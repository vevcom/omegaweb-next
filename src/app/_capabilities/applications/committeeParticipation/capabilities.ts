import { updateCommitteeParticipationParagraphAction, updateCommitteeParticipationVideoLinkAction } from './actions'
import { committeeParticipationContract } from '@/services/applications/committeeParticipation/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const committeeParticipationCapabilities = defineCapabilities(committeeParticipationContract, {
    updateParagraphContent: updateCommitteeParticipationParagraphAction,
    updateVideoLink: updateCommitteeParticipationVideoLinkAction,
})

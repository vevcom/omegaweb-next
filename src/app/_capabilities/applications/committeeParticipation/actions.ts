'use server'
import { committeeParticipationOperations } from '@/services/applications/committeeParticipation/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const updateCommitteeParticipationParagraphAction =
    makeAction(committeeParticipationOperations.updateParagraphContent)

export const updateCommitteeParticipationVideoLinkAction =
    makeAction(committeeParticipationOperations.updateVideoLink)

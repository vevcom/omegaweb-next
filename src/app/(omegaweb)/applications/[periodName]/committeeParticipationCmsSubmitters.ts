'use client'
import { committeeParticipationCapabilities } from '@/capabilities/applications/committeeParticipation/capabilities'
import { ParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import { LinkSubSubmitter } from '@/components/Cms/CmsLink/linkSubSubmitter'

export const CommitteeParticipationParagraphSubmitter = ParagraphSubSubmitter.implement(
    committeeParticipationCapabilities.updateParagraphContent,
)
export const CommitteeParticipationVideoLinkSubmitter = LinkSubSubmitter.implement(
    committeeParticipationCapabilities.updateVideoLink,
)

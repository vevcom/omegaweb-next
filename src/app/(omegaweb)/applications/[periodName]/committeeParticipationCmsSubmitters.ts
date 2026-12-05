'use client'
import { committeeParticipationCapabilities } from '@/capabilities/applications/committeeParticipation/capabilities'
import { implementCmsParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import { implementCmsLinkSubmitter } from '@/components/Cms/CmsLink/CmsLinkSubmitter'

export const committeeParticipationParagraphSubmitter = implementCmsParagraphSubmitter(
    committeeParticipationCapabilities.updateParagraphContent,
)
export const committeeParticipationVideoLinkSubmitter = implementCmsLinkSubmitter(
    committeeParticipationCapabilities.updateVideoLink,
)

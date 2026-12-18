'use client'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { ParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const InterestGroupParagraphSubmitter = ParagraphSubSubmitter.implement(
    interestGroupCapabilities.cmsParagraphs.updateContent,
)

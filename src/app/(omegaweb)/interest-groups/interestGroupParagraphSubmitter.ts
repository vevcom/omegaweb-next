'use client'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { implementCmsParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const interestGroupParagraphSubmitter = implementCmsParagraphSubmitter(
    interestGroupCapabilities.cmsParagraphs.updateContent,
)

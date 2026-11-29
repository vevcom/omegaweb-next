'use client'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'
import { ParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const TeamParagraphSubmitter = ParagraphSubSubmitter.implement(
    careersTeamCapabilities.updateDepartmentParagraph,
)

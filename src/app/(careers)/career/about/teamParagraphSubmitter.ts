'use client'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'
import { implementCmsParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const teamParagraphSubmitter = implementCmsParagraphSubmitter(
    careersTeamCapabilities.updateDepartmentParagraph,
)

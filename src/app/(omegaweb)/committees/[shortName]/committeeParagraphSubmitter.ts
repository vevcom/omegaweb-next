'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { implementCmsParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const committeeParagraphSubmitter = implementCmsParagraphSubmitter(committeeCapabilities.updateParagraphContent)

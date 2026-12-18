'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { ParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const CommitteeParagraphSubmitter = ParagraphSubSubmitter.implement(committeeCapabilities.updateParagraphContent)

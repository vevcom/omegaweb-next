'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { ParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const BioParagraphSubmitter = ParagraphSubSubmitter.implement(userCapabilities.updateBioParagraphContent)

'use client'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import { implementCmsParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const ombulParagraphSubmitter = implementCmsParagraphSubmitter(ombulCapabilities.updateParagraphContent)

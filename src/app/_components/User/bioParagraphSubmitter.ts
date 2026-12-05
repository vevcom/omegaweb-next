'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { implementCmsParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const bioParagraphSubmitter = implementCmsParagraphSubmitter(userCapabilities.updateBioParagraphContent)

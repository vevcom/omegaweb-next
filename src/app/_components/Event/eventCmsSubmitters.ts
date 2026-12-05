'use client'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { implementCmsImageSubmitter } from '@/components/Cms/CmsImage/CmsImageSubmitter'
import { implementCmsParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const eventCoverImageSubmitter = implementCmsImageSubmitter(eventCapabilities.updateCmsCoverImage)

export const eventParagraphSubmitter = implementCmsParagraphSubmitter(eventCapabilities.updateParagraphContent)

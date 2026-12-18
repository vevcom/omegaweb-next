'use client'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { ImageSubSubmitter } from '@/components/Cms/CmsImage/imageSubSubmitter'
import { ParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const EventCoverImageSubmitter = ImageSubSubmitter.implement(eventCapabilities.updateCmsCoverImage)

export const EventParagraphSubmitter = ParagraphSubSubmitter.implement(eventCapabilities.updateParagraphContent)

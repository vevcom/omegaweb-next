'use client'
import { frontpageCapabilities } from '@/capabilities/frontpage/capabilities'
import { ImageSubSubmitter } from '@/components/Cms/CmsImage/imageSubSubmitter'
import { LinkSubSubmitter } from '@/components/Cms/CmsLink/linkSubSubmitter'
import { ParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const FrontpageParagraphSubmitter = ParagraphSubSubmitter.implement(frontpageCapabilities.cmsParagraphs.updateContent)
export const FrontpageImageSubmitter = ImageSubSubmitter.implement(frontpageCapabilities.cmsImages.update)
export const FrontpageLinkSubmitter = LinkSubSubmitter.implement(frontpageCapabilities.cmsLinks.update)

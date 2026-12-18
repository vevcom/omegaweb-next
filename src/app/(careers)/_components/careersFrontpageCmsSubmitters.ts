'use client'
import { careersFrontpageCapabilities } from '@/capabilities/careers/frontpage/capabilities'
import { ImageSubSubmitter } from '@/components/Cms/CmsImage/imageSubSubmitter'
import { LinkSubSubmitter } from '@/components/Cms/CmsLink/linkSubSubmitter'
import { ParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const CareersFrontpageParagraphSubmitter = ParagraphSubSubmitter.implement(
    careersFrontpageCapabilities.cmsParagraphs.updateContent,
)
export const CareersFrontpageImageSubmitter = ImageSubSubmitter.implement(careersFrontpageCapabilities.cmsImages.update)
export const CareersFrontpageLinkSubmitter = LinkSubSubmitter.implement(careersFrontpageCapabilities.cmsLinks.update)

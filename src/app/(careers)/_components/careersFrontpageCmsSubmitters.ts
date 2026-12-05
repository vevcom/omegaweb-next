'use client'
import { careersFrontpageCapabilities } from '@/capabilities/careers/frontpage/capabilities'
import { implementCmsImageSubmitter } from '@/components/Cms/CmsImage/CmsImageSubmitter'
import { implementCmsLinkSubmitter } from '@/components/Cms/CmsLink/CmsLinkSubmitter'
import { implementCmsParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const careersFrontpageParagraphSubmitter = implementCmsParagraphSubmitter(
    careersFrontpageCapabilities.cmsParagraphs.updateContent,
)
export const careersFrontpageImageSubmitter = implementCmsImageSubmitter(careersFrontpageCapabilities.cmsImages.update)
export const careersFrontpageLinkSubmitter = implementCmsLinkSubmitter(careersFrontpageCapabilities.cmsLinks.update)

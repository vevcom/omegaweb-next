'use client'
import { frontpageCapabilities } from '@/capabilities/frontpage/capabilities'
import { implementCmsImageSubmitter } from '@/components/Cms/CmsImage/CmsImageSubmitter'
import { implementCmsLinkSubmitter } from '@/components/Cms/CmsLink/CmsLinkSubmitter'
import { implementCmsParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const frontpageParagraphSubmitter = implementCmsParagraphSubmitter(frontpageCapabilities.cmsParagraphs.updateContent)
export const frontpageImageSubmitter = implementCmsImageSubmitter(frontpageCapabilities.cmsImages.update)
export const frontpageLinkSubmitter = implementCmsLinkSubmitter(frontpageCapabilities.cmsLinks.update)

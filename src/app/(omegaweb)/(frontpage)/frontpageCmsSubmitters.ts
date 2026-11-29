'use client'
import { frontpageCapabilities } from '@/capabilities/frontpage/capabilities'
import { ImageSubSubmitter } from '@/components/Cms/CmsImage/imageSubSubmitter'
import { LinkSubSubmitter } from '@/components/Cms/CmsLink/linkSubSubmitter'

export const FrontpageImageSubmitter = ImageSubSubmitter.implement(frontpageCapabilities.cmsImages.update)
export const FrontpageLinkSubmitter = LinkSubSubmitter.implement(frontpageCapabilities.cmsLinks.update)

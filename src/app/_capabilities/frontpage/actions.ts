'use server'
import { frontpageOperations } from '@/services/frontpage/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const updateSpecialCmsParagraphFrontpageSectionAction = makeAction(frontpageOperations.cmsParagraphs.updateContent)
export const updateSpecialCmsImageFrontpageAction = makeAction(frontpageOperations.cmsImages.update)
export const updateSpecialCmsLinkFrontpageAction = makeAction(frontpageOperations.cmsLinks.update)
export const updateFrontpageSocialIconsAction = makeAction(frontpageOperations.socialIcons.update)

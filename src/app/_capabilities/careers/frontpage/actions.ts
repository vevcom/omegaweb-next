'use server'
import { careersFrontpageOperations } from '@/services/careers/frontpage/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const updateCareersFrontpageSpecialCmsParagraphContentAction = makeAction(
    careersFrontpageOperations.cmsParagraphs.updateContent
)
export const updateCareersFrontpageSpecialCmsImageAction = makeAction(careersFrontpageOperations.cmsImages.update)
export const updateCareersFrontpageSpecialCmsLinkAction = makeAction(careersFrontpageOperations.cmsLinks.update)
export const updateCareersFrontpageSocialIconsAction = makeAction(careersFrontpageOperations.socialIcons.update)

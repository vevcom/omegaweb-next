import {
    updateCareersFrontpageSocialIconsAction,
    updateCareersFrontpageSpecialCmsImageAction,
    updateCareersFrontpageSpecialCmsLinkAction,
    updateCareersFrontpageSpecialCmsParagraphContentAction,
} from './actions'
import { careersFrontpageContract } from '@/services/careers/frontpage/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const careersFrontpageCapabilities = defineCapabilities(careersFrontpageContract, {
    cmsParagraphs: { updateContent: updateCareersFrontpageSpecialCmsParagraphContentAction },
    cmsImages: { update: updateCareersFrontpageSpecialCmsImageAction },
    cmsLinks: { update: updateCareersFrontpageSpecialCmsLinkAction },
    socialIcons: { update: updateCareersFrontpageSocialIconsAction },
})

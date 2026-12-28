import {
    updateFrontpageSocialIconsAction,
    updateSpecialCmsImageFrontpageAction,
    updateSpecialCmsLinkFrontpageAction,
    updateSpecialCmsParagraphFrontpageSectionAction,
} from './actions'
import { frontpageContract } from '@/services/frontpage/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const frontpageCapabilities = defineCapabilities(frontpageContract, {
    cmsParagraphs: { updateContent: updateSpecialCmsParagraphFrontpageSectionAction },
    cmsImages: { update: updateSpecialCmsImageFrontpageAction },
    cmsLinks: { update: updateSpecialCmsLinkFrontpageAction },
    socialIcons: { update: updateFrontpageSocialIconsAction },
})

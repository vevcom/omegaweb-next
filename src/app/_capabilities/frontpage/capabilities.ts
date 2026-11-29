import { frontpageContract } from '@/services/frontpage/contract'
import { updateSpecialCmsImageFrontpageAction, updateSpecialCmsLinkFrontpageAction } from '@/services/frontpage/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const frontpageCapabilities = defineCapabilities(frontpageContract, {
    cmsImages: { update: updateSpecialCmsImageFrontpageAction },
    cmsLinks: { update: updateSpecialCmsLinkFrontpageAction },
})

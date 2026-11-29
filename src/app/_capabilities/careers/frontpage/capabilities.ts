import { careersFrontpageContract } from '@/services/careers/frontpage/contract'
import {
    updateCareersFrontpageSpecialCmsImageAction,
    updateCareersFrontpageSpecialCmsLinkAction,
} from '@/services/careers/frontpage/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const careersFrontpageCapabilities = defineCapabilities(careersFrontpageContract, {
    cmsImages: { update: updateCareersFrontpageSpecialCmsImageAction },
    cmsLinks: { update: updateCareersFrontpageSpecialCmsLinkAction },
})

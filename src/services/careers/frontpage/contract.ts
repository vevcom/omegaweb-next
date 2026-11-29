import { careersFrontpageAuth } from './auth'
import { cmsImageContract } from '@/services/cms/images/contract'
import { cmsLinkContract } from '@/services/cms/links/contract'
import { defineContract } from '@/services/serviceContract'

export const careersFrontpageContract = defineContract('careersFrontpage', {
    cmsImages: cmsImageContract.implement({ authorizers: careersFrontpageAuth.cmsImages }),
    cmsLinks: cmsLinkContract.implement({ authorizers: careersFrontpageAuth.cmsLinks }),
})

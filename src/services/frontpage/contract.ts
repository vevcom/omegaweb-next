import { frontpageAuth } from './auth'
import { cmsImageContract } from '@/services/cms/images/contract'
import { cmsLinkContract } from '@/services/cms/links/contract'
import { defineContract } from '@/services/serviceContract'

export const frontpageContract = defineContract('frontpage', {
    cmsImages: cmsImageContract.implement({ authorizers: frontpageAuth.cmsImages }),
    cmsLinks: cmsLinkContract.implement({ authorizers: frontpageAuth.cmsLinks }),
})

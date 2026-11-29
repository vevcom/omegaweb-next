import '@ow-server-only'
import { careersFrontpageAuth } from './auth'
import { careersFrontpageContract } from './contract'
import { careersFrontpageCmsImages, careersFrontpageCmsLinks, careersFrontpageCmsParagraphs } from './constants'
import { implementSpecialCmsParagraphs } from '@/cms/paragraphs/implement'
import { implementSpecialCmsImages } from '@/cms/images/implement'
import { implementSpecialCmsLinks } from '@/cms/links/implement'

export const careersFrontpageOperations = {
    cmsParagraphs: implementSpecialCmsParagraphs({
        specials: careersFrontpageCmsParagraphs,
        authorizers: careersFrontpageAuth.cmsParagraphs,
    }),

    cmsImages: implementSpecialCmsImages(careersFrontpageContract.cmsImages, {
        specials: careersFrontpageCmsImages,
    }),

    cmsLinks: implementSpecialCmsLinks(careersFrontpageContract.cmsLinks, {
        specials: careersFrontpageCmsLinks,
    }),
} as const

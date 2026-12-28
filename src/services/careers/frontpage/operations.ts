import '@ow-server-only'
import { careersFrontpageContract } from './contract'
import { careersFrontpageCmsImages, careersFrontpageCmsLinks, careersFrontpageCmsParagraphs } from './constants'
import { implementSpecialCmsParagraphs } from '@/cms/paragraphs/implement'
import { implementSpecialCmsImages } from '@/cms/images/implement'
import { implementSpecialCmsLinks } from '@/cms/links/implement'
import { implementSpecialSocialIcons } from '@/services/socialIcons/implement'

export const careersFrontpageOperations = {
    cmsParagraphs: implementSpecialCmsParagraphs(careersFrontpageContract.cmsParagraphs, {
        specials: careersFrontpageCmsParagraphs,
    }),

    cmsImages: implementSpecialCmsImages(careersFrontpageContract.cmsImages, {
        specials: careersFrontpageCmsImages,
    }),

    cmsLinks: implementSpecialCmsLinks(careersFrontpageContract.cmsLinks, {
        specials: careersFrontpageCmsLinks,
    }),

    socialIcons: implementSpecialSocialIcons(careersFrontpageContract.socialIcons, { special: 'CAREER_FOOTER' }),
} as const

import '@ow-server-only'
import { frontpageContract } from './contract'
import { implementSpecialCmsParagraphs } from '@/cms/paragraphs/implement'
import { implementSpecialCmsImages } from '@/cms/images/implement'
import { implementSpecialCmsLinks } from '@/cms/links/implement'
import { implementSpecialSocialIcons } from '@/services/socialIcons/implement'

export const frontpageOperations = {
    cmsParagraphs: implementSpecialCmsParagraphs(frontpageContract.cmsParagraphs, {
        specials: ['FRONTPAGE_1', 'FRONTPAGE_2', 'FRONTPAGE_3', 'FRONTPAGE_4'],
    }),

    cmsImages: implementSpecialCmsImages(frontpageContract.cmsImages, {
        specials: ['FRONTPAGE_1', 'FRONTPAGE_2', 'FRONTPAGE_3', 'FRONTPAGE_4'],
    }),

    cmsLinks: implementSpecialCmsLinks(frontpageContract.cmsLinks, {
        specials: ['FRONTPAGE_1', 'FRONTPAGE_2', 'FRONTPAGE_3', 'FRONTPAGE_4'],
    }),

    socialIcons: implementSpecialSocialIcons(frontpageContract.socialIcons, { special: 'FRONTPAGE_FOOTER' }),
} as const

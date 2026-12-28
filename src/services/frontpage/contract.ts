import { Require } from '@/auth/authorizer/Require'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { cmsImageContract } from '@/services/cms/images/contract'
import { cmsLinkContract } from '@/services/cms/links/contract'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { socialIconsContract } from '@/services/socialIcons/contract'
import { defineContract } from '@/services/serviceContract'

const frontpageAdmin = Require.permission('FRONTPAGE_ADMIN')

export const frontpageContract = defineContract('frontpage', {
    cmsParagraphs: cmsParagraphContract.implement({
        authorizers: {
            read: Require.nothing(),
            updateContent: frontpageAdmin,
        },
    }),
    cmsImages: cmsImageContract.implement({
        authorizers: {
            read: Require.nothing(),
            update: cmsImageAuth.updateAuthorizer(frontpageAdmin),
        },
    }),
    cmsLinks: cmsLinkContract.implement({
        authorizers: {
            read: Require.nothing(),
            update: frontpageAdmin,
        },
    }),
    socialIcons: socialIconsContract.implement({
        authorizers: {
            read: Require.nothing(),
            update: frontpageAdmin,
        },
    }),
})

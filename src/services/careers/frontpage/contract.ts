import { Require } from '@/auth/authorizer/Require'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { cmsImageContract } from '@/services/cms/images/contract'
import { cmsLinkContract } from '@/services/cms/links/contract'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { socialIconsContract } from '@/services/socialIcons/contract'
import { defineContract } from '@/services/serviceContract'

const editCareersFrontpage = Require.permission('JOBAD_ADMIN').or().permission('COMMITTEE_ADMIN')

export const careersFrontpageContract = defineContract('careersFrontpage', {
    cmsParagraphs: cmsParagraphContract.implement({
        authorizers: {
            read: Require.nothing(),
            updateContent: editCareersFrontpage,
        },
    }),
    cmsImages: cmsImageContract.implement({
        authorizers: {
            read: Require.nothing(),
            update: cmsImageAuth.updateAuthorizer(editCareersFrontpage),
        },
    }),
    cmsLinks: cmsLinkContract.implement({
        authorizers: {
            read: Require.nothing(),
            update: editCareersFrontpage,
        },
    }),
    socialIcons: socialIconsContract.implement({
        authorizers: {
            read: Require.nothing(),
            update: editCareersFrontpage,
        },
    }),
})

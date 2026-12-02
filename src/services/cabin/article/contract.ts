import { Require } from '@/auth/authorizer/Require'
import { articleContract } from '@/services/cms/articles/contract'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { defineContract } from '@/services/serviceContract'

const update = Require.permission('CABIN_ADMIN')
const updateImage = cmsImageAuth.updateRule(update)

export const cabinArticleContract = defineContract('cabinArticle', {
    read: { authorizer: Require.nothing() },
    article: articleContract.implement({ authorizers: {
        update,
        addSection: update,
        reorderSections: update,
        coverImage: updateImage,
    } }),
    articleSections: articleSectionContract.implement({ authorizers: {
        update,
        addPart: update,
        removePart: update,
        cmsParagraph: update,
        cmsImage: updateImage,
        cmsLink: update,
    } }),
})

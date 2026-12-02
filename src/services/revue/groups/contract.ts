import { revueGroupAuth } from './auth'
import { revueGroupSchemas } from './schemas'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { defineContract } from '@/services/serviceContract'

const updateArticleSectionImage = cmsImageAuth.updateRule(revueGroupAuth.updateArticleSection)

export const revueGroupContract = defineContract('revueGroups', {
    articleSection: articleSectionContract.implement({
        implementationParams: revueGroupSchemas.params.articleSection,
        authorizers: {
            update: revueGroupAuth.updateArticleSection,
            addPart: revueGroupAuth.updateArticleSection,
            removePart: revueGroupAuth.updateArticleSection,
            cmsParagraph: revueGroupAuth.updateArticleSection,
            cmsImage: updateArticleSectionImage,
            cmsLink: revueGroupAuth.updateArticleSection,
        },
    }),
})

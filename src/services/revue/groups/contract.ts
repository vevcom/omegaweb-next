import { revueAdminUnlessPensioned, revueGroupAuth } from './auth'
import { revueGroupDataFieldSchemas, revueGroupParamsFieldSchemas, revueGroupSchemas } from './schemas'
import { articleSectionContract } from '@/services/cms/articleSections/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { defineContract } from '@/services/serviceContract'

const updateArticleSectionImage = cmsImageAuth.updateRule(revueGroupAuth.updateArticleSection)

const revueGroupId = revueGroupParamsFieldSchemas.pick({ revueGroupId: true })

export const revueGroupContract = defineContract('revueGroups', {
    update: {
        params: revueGroupId,
        data: revueGroupDataFieldSchemas.pick({ name: true }),
        authorizer: revueAdminUnlessPensioned,
    },
    destroy: {
        params: revueGroupId,
        authorizer: revueAdminUnlessPensioned,
    },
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

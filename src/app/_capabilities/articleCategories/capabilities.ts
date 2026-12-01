import { articleCategoryContract } from '@/services/articleCategories/contract'
import {
    updateArticleCategoryAdminLevelVisibilityAction,
    updateArticleCategoryArticleAction,
    updateArticleCategoryArticleAddSectionAction,
    updateArticleCategoryArticleCmsImageAction,
    updateArticleCategoryArticleCmsLinkAction,
    updateArticleCategoryArticleCmsParagraphAction,
    updateArticleCategoryArticleCoverImageAction,
    updateArticleCategoryArticleReorderSectionsAction,
    updateArticleCategoryArticleSectionAction,
    updateArticleCategoryArticleSectionsAddPartAction,
    updateArticleCategoryArticleSectionsRemovePartAction,
    updateArticleCategoryRegularLevelVisibilityAction,
} from '@/services/articleCategories/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const articleCategoryCapabilities = defineCapabilities(articleCategoryContract, {
    visibility: {
        updateRegularLevel: updateArticleCategoryRegularLevelVisibilityAction,
        updateAdminLevel: updateArticleCategoryAdminLevelVisibilityAction,
    },
    article: {
        update: updateArticleCategoryArticleAction,
        addSection: updateArticleCategoryArticleAddSectionAction,
        reorderSections: updateArticleCategoryArticleReorderSectionsAction,
        coverImage: updateArticleCategoryArticleCoverImageAction,
    },
    articleSections: {
        update: updateArticleCategoryArticleSectionAction,
        addPart: updateArticleCategoryArticleSectionsAddPartAction,
        removePart: updateArticleCategoryArticleSectionsRemovePartAction,
        cmsParagraph: updateArticleCategoryArticleCmsParagraphAction,
        cmsImage: updateArticleCategoryArticleCmsImageAction,
        cmsLink: updateArticleCategoryArticleCmsLinkAction,
    },
})

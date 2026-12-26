import {
    addArticleToCategoryAction,
    createArticleCategoryAction,
    destroyArticleCategoryAction,
    removeArticleFromCategoryAction,
    updateArticleCategoryAction,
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
} from './actions'
import { articleCategoryContract } from '@/services/articleCategories/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const articleCategoryCapabilities = defineCapabilities(articleCategoryContract, {
    create: createArticleCategoryAction,
    destroy: destroyArticleCategoryAction,
    update: updateArticleCategoryAction,
    addArticleToCategory: addArticleToCategoryAction,
    removeArticleFromCategory: removeArticleFromCategoryAction,
    visibility: {
        updateRegularLevel: updateArticleCategoryRegularLevelVisibilityAction,
        updateAdminLevel: updateArticleCategoryAdminLevelVisibilityAction,
    },
    article: {
        update: updateArticleCategoryArticleAction,
        addSection: updateArticleCategoryArticleAddSectionAction,
        reorderSections: updateArticleCategoryArticleReorderSectionsAction,
        coverImage: updateArticleCategoryArticleCoverImageAction,
        sections: {
            update: updateArticleCategoryArticleSectionAction,
            addPart: updateArticleCategoryArticleSectionsAddPartAction,
            removePart: updateArticleCategoryArticleSectionsRemovePartAction,
            cmsParagraph: updateArticleCategoryArticleCmsParagraphAction,
            cmsImage: updateArticleCategoryArticleCmsImageAction,
            cmsLink: updateArticleCategoryArticleCmsLinkAction,
        },
    },
})

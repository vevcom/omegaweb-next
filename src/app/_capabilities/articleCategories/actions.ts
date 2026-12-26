'use server'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createArticleCategoryAction = makeAction(articleCategoryOperations.create)
export const destroyArticleCategoryAction = makeAction(articleCategoryOperations.destroy)
export const updateArticleCategoryAction = makeAction(articleCategoryOperations.update)
export const addArticleToCategoryAction = makeAction(articleCategoryOperations.addArticleToCategory)
export const removeArticleFromCategoryAction = makeAction(articleCategoryOperations.removeArticleFromCategory)

export const updateArticleCategoryRegularLevelVisibilityAction = makeAction(
    articleCategoryOperations.visibility.updateRegularLevel
)
export const updateArticleCategoryAdminLevelVisibilityAction = makeAction(
    articleCategoryOperations.visibility.updateAdminLevel
)

export const updateArticleCategoryArticleAction = makeAction(
    articleCategoryOperations.article.update
)
export const updateArticleCategoryArticleAddSectionAction = makeAction(
    articleCategoryOperations.article.addSection
)
export const updateArticleCategoryArticleReorderSectionsAction = makeAction(
    articleCategoryOperations.article.reorderSections
)
export const updateArticleCategoryArticleCoverImageAction = makeAction(
    articleCategoryOperations.article.coverImage
)
export const updateArticleCategoryArticleSectionAction = makeAction(
    articleCategoryOperations.article.sections.update
)
export const updateArticleCategoryArticleSectionsAddPartAction = makeAction(
    articleCategoryOperations.article.sections.addPart
)
export const updateArticleCategoryArticleSectionsRemovePartAction = makeAction(
    articleCategoryOperations.article.sections.removePart
)
export const updateArticleCategoryArticleCmsImageAction = makeAction(
    articleCategoryOperations.article.sections.cmsImage
)
export const updateArticleCategoryArticleCmsParagraphAction = makeAction(
    articleCategoryOperations.article.sections.cmsParagraph
)
export const updateArticleCategoryArticleCmsLinkAction = makeAction(
    articleCategoryOperations.article.sections.cmsLink
)

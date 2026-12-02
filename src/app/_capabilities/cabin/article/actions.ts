'use server'
import { cabinArticleOperations } from '@/services/cabin/article/operations'
import { makeAction } from '@/services/serverAction'

export const updateCabinArticleAction = makeAction(cabinArticleOperations.article.update)
export const addCabinArticleSectionAction = makeAction(cabinArticleOperations.article.addSection)
export const reorderCabinArticleSectionsAction = makeAction(cabinArticleOperations.article.reorderSections)
export const updateCabinArticleCoverImageAction = makeAction(cabinArticleOperations.article.coverImage)
export const updateCabinArticleSectionAction = makeAction(cabinArticleOperations.article.updateSection)
export const addCabinArticleSectionPartAction = makeAction(cabinArticleOperations.article.addPart)
export const removeCabinArticleSectionPartAction = makeAction(cabinArticleOperations.article.removePart)
export const updateCabinArticleParagraphAction = makeAction(cabinArticleOperations.article.cmsParagraph)
export const updateCabinArticleImageAction = makeAction(cabinArticleOperations.article.cmsImage)
export const updateCabinArticleLinkAction = makeAction(cabinArticleOperations.article.cmsLink)

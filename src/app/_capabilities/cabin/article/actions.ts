'use server'
import { cabinArticleOperations } from '@/services/cabin/article/operations'
import { makeAction } from '@/services/serverAction'

export const updateCabinArticleAction = makeAction(cabinArticleOperations.update.update)
export const addCabinArticleSectionAction = makeAction(cabinArticleOperations.update.addSection)
export const reorderCabinArticleSectionsAction = makeAction(cabinArticleOperations.update.reorderSections)
export const updateCabinArticleCoverImageAction = makeAction(cabinArticleOperations.update.coverImage)
export const updateCabinArticleSectionAction = makeAction(cabinArticleOperations.update.articleSections.update)
export const addCabinArticleSectionPartAction = makeAction(cabinArticleOperations.update.articleSections.addPart)
export const removeCabinArticleSectionPartAction = makeAction(cabinArticleOperations.update.articleSections.removePart)
export const updateCabinArticleParagraphAction = makeAction(cabinArticleOperations.update.articleSections.cmsParagraph)
export const updateCabinArticleImageAction = makeAction(cabinArticleOperations.update.articleSections.cmsImage)
export const updateCabinArticleLinkAction = makeAction(cabinArticleOperations.update.articleSections.cmsLink)

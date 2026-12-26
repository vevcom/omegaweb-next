'use server'
import { cabinArticleOperations } from '@/services/cabin/article/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const updateCabinArticleAction = makeAction(cabinArticleOperations.article.update)
export const addCabinArticleSectionAction = makeAction(cabinArticleOperations.article.addSection)
export const reorderCabinArticleSectionsAction = makeAction(cabinArticleOperations.article.reorderSections)
export const updateCabinArticleCoverImageAction = makeAction(cabinArticleOperations.article.coverImage)
export const updateCabinArticleSectionAction = makeAction(cabinArticleOperations.article.sections.update)
export const addCabinArticleSectionPartAction = makeAction(cabinArticleOperations.article.sections.addPart)
export const removeCabinArticleSectionPartAction = makeAction(cabinArticleOperations.article.sections.removePart)
export const updateCabinArticleParagraphAction = makeAction(cabinArticleOperations.article.sections.cmsParagraph)
export const updateCabinArticleImageAction = makeAction(cabinArticleOperations.article.sections.cmsImage)
export const updateCabinArticleLinkAction = makeAction(cabinArticleOperations.article.sections.cmsLink)

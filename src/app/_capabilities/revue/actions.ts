'use server'
import { revueOperations } from '@/services/revue/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createRevueAction = makeAction(revueOperations.create)
export const updateRevueAction = makeAction(revueOperations.update)
export const destroyRevueAction = makeAction(revueOperations.destroy)

export const updateRevueArticleAction = makeAction(revueOperations.article.update)
export const updateRevueArticleAddSectionAction = makeAction(revueOperations.article.addSection)
export const updateRevueArticleReorderSectionsAction = makeAction(revueOperations.article.reorderSections)
export const updateRevueArticleCoverImageAction = makeAction(revueOperations.article.coverImage)
export const updateRevueArticleSectionAction = makeAction(revueOperations.article.sections.update)
export const updateRevueArticleSectionsAddPartAction = makeAction(revueOperations.article.sections.addPart)
export const updateRevueArticleSectionsRemovePartAction = makeAction(revueOperations.article.sections.removePart)
export const updateRevueArticleCmsParagraphAction = makeAction(revueOperations.article.sections.cmsParagraph)
export const updateRevueArticleCmsImageAction = makeAction(revueOperations.article.sections.cmsImage)
export const updateRevueArticleCmsLinkAction = makeAction(revueOperations.article.sections.cmsLink)

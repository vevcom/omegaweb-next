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

export const updateRevueTeaserArticleAction = makeAction(revueOperations.teaserArticle.update)
export const updateRevueTeaserArticleAddSectionAction = makeAction(revueOperations.teaserArticle.addSection)
export const updateRevueTeaserArticleReorderSectionsAction = makeAction(revueOperations.teaserArticle.reorderSections)
export const updateRevueTeaserArticleCoverImageAction = makeAction(revueOperations.teaserArticle.coverImage)
export const updateRevueTeaserArticleSectionAction = makeAction(revueOperations.teaserArticle.sections.update)
export const updateRevueTeaserArticleSectionsAddPartAction = makeAction(revueOperations.teaserArticle.sections.addPart)
export const updateRevueTeaserArticleSectionsRemovePartAction = makeAction(revueOperations.teaserArticle.sections.removePart)
export const updateRevueTeaserArticleCmsParagraphAction = makeAction(revueOperations.teaserArticle.sections.cmsParagraph)
export const updateRevueTeaserArticleCmsImageAction = makeAction(revueOperations.teaserArticle.sections.cmsImage)
export const updateRevueTeaserArticleCmsLinkAction = makeAction(revueOperations.teaserArticle.sections.cmsLink)

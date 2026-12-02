'use server'
import { committeeOperations } from '@/services/groups/committees/operations'
import { makeAction } from '@/services/serverAction'

export const updateCommitteeArticleAction = makeAction(committeeOperations.article.update)
export const updateCommitteeArticleAddSectionAction = makeAction(committeeOperations.article.addSection)
export const updateCommitteeArticleReorderSectionsAction = makeAction(committeeOperations.article.reorderSections)
export const updateCommitteeArticleCoverImageAction = makeAction(committeeOperations.article.coverImage)
export const updateCommitteeArticleSectionAction = makeAction(committeeOperations.article.sections.update)
export const updateCommitteeArticleSectionsAddPartAction = makeAction(committeeOperations.article.sections.addPart)
export const updateCommitteeArticleSectionsRemovePartAction = makeAction(committeeOperations.article.sections.removePart)
export const updateCommitteeArticleCmsParagraphAction = makeAction(committeeOperations.article.sections.cmsParagraph)
export const updateCommitteeArticleCmsImageAction = makeAction(committeeOperations.article.sections.cmsImage)
export const updateCommitteeArticleCmsLinkAction = makeAction(committeeOperations.article.sections.cmsLink)

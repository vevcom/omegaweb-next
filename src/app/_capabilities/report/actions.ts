'use server'
import { reportOperations } from '@/services/report/operations'
import { makeAction } from '@/services/serverAction'

export const updateReportArticleAction = makeAction(reportOperations.article.update)
export const addReportArticleSectionAction = makeAction(reportOperations.article.addSection)
export const reorderReportArticleSectionsAction = makeAction(reportOperations.article.reorderSections)
export const updateReportArticleCoverImageAction = makeAction(reportOperations.article.coverImage)
export const updateReportArticleSectionAction = makeAction(reportOperations.article.updateSection)
export const addReportArticleSectionPartAction = makeAction(reportOperations.article.addPart)
export const removeReportArticleSectionPartAction = makeAction(reportOperations.article.removePart)
export const updateReportArticleParagraphAction = makeAction(reportOperations.article.cmsParagraph)
export const updateReportArticleImageAction = makeAction(reportOperations.article.cmsImage)
export const updateReportArticleLinkAction = makeAction(reportOperations.article.cmsLink)

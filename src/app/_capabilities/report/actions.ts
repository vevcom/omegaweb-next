'use server'
import { reportOperations } from '@/services/report/operations'
import { makeAction } from '@/services/serverAction'

export const updateReportArticleAction = makeAction(reportOperations.update.update)
export const addReportArticleSectionAction = makeAction(reportOperations.update.addSection)
export const reorderReportArticleSectionsAction = makeAction(reportOperations.update.reorderSections)
export const updateReportArticleCoverImageAction = makeAction(reportOperations.update.coverImage)
export const updateReportArticleSectionAction = makeAction(reportOperations.update.articleSections.update)
export const addReportArticleSectionPartAction = makeAction(reportOperations.update.articleSections.addPart)
export const removeReportArticleSectionPartAction = makeAction(reportOperations.update.articleSections.removePart)
export const updateReportArticleParagraphAction = makeAction(reportOperations.update.articleSections.cmsParagraph)
export const updateReportArticleImageAction = makeAction(reportOperations.update.articleSections.cmsImage)
export const updateReportArticleLinkAction = makeAction(reportOperations.update.articleSections.cmsLink)

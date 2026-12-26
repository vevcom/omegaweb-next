'use server'
import { reportOperations } from '@/services/report/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const updateReportArticleAction = makeAction(reportOperations.article.update)
export const addReportArticleSectionAction = makeAction(reportOperations.article.addSection)
export const reorderReportArticleSectionsAction = makeAction(reportOperations.article.reorderSections)
export const updateReportArticleCoverImageAction = makeAction(reportOperations.article.coverImage)
export const updateReportArticleSectionAction = makeAction(reportOperations.article.sections.update)
export const addReportArticleSectionPartAction = makeAction(reportOperations.article.sections.addPart)
export const removeReportArticleSectionPartAction = makeAction(reportOperations.article.sections.removePart)
export const updateReportArticleParagraphAction = makeAction(reportOperations.article.sections.cmsParagraph)
export const updateReportArticleImageAction = makeAction(reportOperations.article.sections.cmsImage)
export const updateReportArticleLinkAction = makeAction(reportOperations.article.sections.cmsLink)

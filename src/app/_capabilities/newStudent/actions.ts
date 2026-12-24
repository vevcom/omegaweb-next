'use server'
import { newStudentOperations } from '@/services/newStudent/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const updateNewStudentArticleAction = makeAction(newStudentOperations.article.update)
export const addNewStudentArticleSectionAction = makeAction(newStudentOperations.article.addSection)
export const reorderNewStudentArticleSectionsAction = makeAction(newStudentOperations.article.reorderSections)
export const updateNewStudentArticleCoverImageAction = makeAction(newStudentOperations.article.coverImage)
export const updateNewStudentArticleSectionAction = makeAction(newStudentOperations.article.sections.update)
export const addNewStudentArticleSectionPartAction = makeAction(newStudentOperations.article.sections.addPart)
export const removeNewStudentArticleSectionPartAction = makeAction(newStudentOperations.article.sections.removePart)
export const updateNewStudentArticleParagraphAction = makeAction(newStudentOperations.article.sections.cmsParagraph)
export const updateNewStudentArticleImageAction = makeAction(newStudentOperations.article.sections.cmsImage)
export const updateNewStudentArticleLinkAction = makeAction(newStudentOperations.article.sections.cmsLink)

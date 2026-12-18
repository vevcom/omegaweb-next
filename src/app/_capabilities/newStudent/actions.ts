'use server'
import { newStudentOperations } from '@/services/newStudent/operations'
import { makeAction } from '@/services/serverAction'

export const updateNewStudentArticleAction = makeAction(newStudentOperations.update.update)
export const addNewStudentArticleSectionAction = makeAction(newStudentOperations.update.addSection)
export const reorderNewStudentArticleSectionsAction = makeAction(newStudentOperations.update.reorderSections)
export const updateNewStudentArticleCoverImageAction = makeAction(newStudentOperations.update.coverImage)
export const updateNewStudentArticleSectionAction = makeAction(newStudentOperations.update.articleSections.update)
export const addNewStudentArticleSectionPartAction = makeAction(newStudentOperations.update.articleSections.addPart)
export const removeNewStudentArticleSectionPartAction = makeAction(newStudentOperations.update.articleSections.removePart)
export const updateNewStudentArticleParagraphAction = makeAction(newStudentOperations.update.articleSections.cmsParagraph)
export const updateNewStudentArticleImageAction = makeAction(newStudentOperations.update.articleSections.cmsImage)
export const updateNewStudentArticleLinkAction = makeAction(newStudentOperations.update.articleSections.cmsLink)

'use server'
import { newStudentOperations } from '@/services/newStudent/operations'
import { makeAction } from '@/services/serverAction'

export const updateNewStudentArticleAction = makeAction(newStudentOperations.article.update)
export const addNewStudentArticleSectionAction = makeAction(newStudentOperations.article.addSection)
export const reorderNewStudentArticleSectionsAction = makeAction(newStudentOperations.article.reorderSections)
export const updateNewStudentArticleCoverImageAction = makeAction(newStudentOperations.article.coverImage)
export const updateNewStudentArticleSectionAction = makeAction(newStudentOperations.article.updateSection)
export const addNewStudentArticleSectionPartAction = makeAction(newStudentOperations.article.addPart)
export const removeNewStudentArticleSectionPartAction = makeAction(newStudentOperations.article.removePart)
export const updateNewStudentArticleParagraphAction = makeAction(newStudentOperations.article.cmsParagraph)
export const updateNewStudentArticleImageAction = makeAction(newStudentOperations.article.cmsImage)
export const updateNewStudentArticleLinkAction = makeAction(newStudentOperations.article.cmsLink)

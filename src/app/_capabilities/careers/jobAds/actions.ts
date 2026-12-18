'use server'
import { makeAction } from '@/services/serverAction'
import { jobAdOperations } from '@/services/careers/jobAds/operations'

export const createJobAdAction = makeAction(jobAdOperations.create)
export const destroyJobAdAction = makeAction(jobAdOperations.destroy)
export const readInactiveJobAdsPageAction = makeAction(jobAdOperations.readInactivePage)
export const updateJobAdAction = makeAction(jobAdOperations.update)

export const updateJobAdArticleAction = makeAction(
    jobAdOperations.article.update
)
export const updateJobAdArticleAddSectionAction = makeAction(
    jobAdOperations.article.addSection
)
export const updateJobAdArticleReorderSectionsAction = makeAction(
    jobAdOperations.article.reorderSections
)
export const updateJobAdArticleCoverImageAction = makeAction(
    jobAdOperations.article.coverImage
)
export const updateJobAdArticleSectionAction = makeAction(
    jobAdOperations.article.updateSection
)
export const updateJobAdArticleSectionsAddPartAction = makeAction(
    jobAdOperations.article.addPart
)
export const updateJobAdArticleSectionsRemovePartAction = makeAction(
    jobAdOperations.article.removePart
)
export const updateJobAdArticleCmsImageAction = makeAction(
    jobAdOperations.article.cmsImage
)
export const updateJobAdArticleCmsParagraphAction = makeAction(
    jobAdOperations.article.cmsParagraph
)
export const updateJobAdArticleCmsLinkAction = makeAction(
    jobAdOperations.article.cmsLink
)

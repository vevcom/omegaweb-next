'use server'
import { makeAction } from '@/lib/capabilities/makeAction'
import { jobAdOperations } from '@/services/careers/jobAds/operations'

export const countOpenedJobAdAction = makeAction(jobAdOperations.countOpened)
export const countShownJobAdsAction = makeAction(jobAdOperations.countShown)
export const createJobAdAction = makeAction(jobAdOperations.create)
export const destroyJobAdAction = makeAction(jobAdOperations.destroy)
export const followJobAdApplyLinkAction = makeAction(jobAdOperations.followApplyLink)
export const readInactiveJobAdsPageAction = makeAction(jobAdOperations.readInactivePage)
export const readJobAdStatisticsAction = makeAction(jobAdOperations.readStatistics)
export const updateJobAdAction = makeAction(jobAdOperations.update)
export const updateJobAdApplyLinkAction = makeAction(jobAdOperations.updateApplyLink)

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
    jobAdOperations.article.sections.update
)
export const updateJobAdArticleSectionsAddPartAction = makeAction(
    jobAdOperations.article.sections.addPart
)
export const updateJobAdArticleSectionsRemovePartAction = makeAction(
    jobAdOperations.article.sections.removePart
)
export const updateJobAdArticleCmsImageAction = makeAction(
    jobAdOperations.article.sections.cmsImage
)
export const updateJobAdArticleCmsParagraphAction = makeAction(
    jobAdOperations.article.sections.cmsParagraph
)
export const updateJobAdArticleCmsLinkAction = makeAction(
    jobAdOperations.article.sections.cmsLink
)

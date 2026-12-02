'use server'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { makeAction } from '@/services/serverAction'

export const updateInterestGroupArticleSectionAction = makeAction(interestGroupOperations.articleSection.update)
export const addPartToInterestGroupArticleSectionAction = makeAction(interestGroupOperations.articleSection.addPart)
export const removePartFromInterestGroupArticleSectionAction = makeAction(
    interestGroupOperations.articleSection.removePart
)
export const updateInterestGroupCmsParagraphAction = makeAction(interestGroupOperations.articleSection.cmsParagraph)
export const updateInterestGroupCmsImageAction = makeAction(interestGroupOperations.articleSection.cmsImage)
export const updateInterestGroupCmsLinkAction = makeAction(interestGroupOperations.articleSection.cmsLink)

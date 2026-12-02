'use server'
import { revueGroupOperations } from '@/services/revue/groups/operations'
import { makeAction } from '@/services/serverAction'

export const updateRevueGroupArticleSectionAction = makeAction(revueGroupOperations.articleSection.update)
export const addPartToRevueGroupArticleSectionAction = makeAction(revueGroupOperations.articleSection.addPart)
export const removePartFromRevueGroupArticleSectionAction = makeAction(revueGroupOperations.articleSection.removePart)
export const updateRevueGroupCmsParagraphAction = makeAction(revueGroupOperations.articleSection.cmsParagraph)
export const updateRevueGroupCmsImageAction = makeAction(revueGroupOperations.articleSection.cmsImage)
export const updateRevueGroupCmsLinkAction = makeAction(revueGroupOperations.articleSection.cmsLink)

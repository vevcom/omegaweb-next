'use server'
import { revueFrontpageOperations } from '@/services/revue/frontpage/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

const { article } = revueFrontpageOperations.mainRevueInfo

export const updateMainRevueInfoAction = makeAction(article.update)
export const updateMainRevueInfoAddSectionAction = makeAction(article.addSection)
export const updateMainRevueInfoReorderSectionsAction = makeAction(article.reorderSections)
export const updateMainRevueInfoCoverImageAction = makeAction(article.coverImage)
export const updateMainRevueInfoSectionAction = makeAction(article.sections.update)
export const updateMainRevueInfoSectionsAddPartAction = makeAction(article.sections.addPart)
export const updateMainRevueInfoSectionsRemovePartAction = makeAction(article.sections.removePart)
export const updateMainRevueInfoCmsParagraphAction = makeAction(article.sections.cmsParagraph)
export const updateMainRevueInfoCmsImageAction = makeAction(article.sections.cmsImage)
export const updateMainRevueInfoCmsLinkAction = makeAction(article.sections.cmsLink)

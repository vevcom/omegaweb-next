import {
    addCabinArticleSectionAction,
    addCabinArticleSectionPartAction,
    removeCabinArticleSectionPartAction,
    reorderCabinArticleSectionsAction,
    updateCabinArticleAction,
    updateCabinArticleCoverImageAction,
    updateCabinArticleImageAction,
    updateCabinArticleLinkAction,
    updateCabinArticleParagraphAction,
    updateCabinArticleSectionAction,
} from './actions'
import { cabinArticleContract } from '@/services/cabin/article/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const cabinArticleCapabilities = defineCapabilities(cabinArticleContract, {
    article: {
        update: updateCabinArticleAction,
        addSection: addCabinArticleSectionAction,
        reorderSections: reorderCabinArticleSectionsAction,
        coverImage: updateCabinArticleCoverImageAction,
        updateSection: updateCabinArticleSectionAction,
        addPart: addCabinArticleSectionPartAction,
        removePart: removeCabinArticleSectionPartAction,
        cmsParagraph: updateCabinArticleParagraphAction,
        cmsImage: updateCabinArticleImageAction,
        cmsLink: updateCabinArticleLinkAction,
    },
})

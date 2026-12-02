import {
    addReportArticleSectionAction,
    addReportArticleSectionPartAction,
    removeReportArticleSectionPartAction,
    reorderReportArticleSectionsAction,
    updateReportArticleAction,
    updateReportArticleCoverImageAction,
    updateReportArticleImageAction,
    updateReportArticleLinkAction,
    updateReportArticleParagraphAction,
    updateReportArticleSectionAction,
} from './actions'
import { reportContract } from '@/services/report/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const reportCapabilities = defineCapabilities(reportContract, {
    article: {
        update: updateReportArticleAction,
        addSection: addReportArticleSectionAction,
        reorderSections: reorderReportArticleSectionsAction,
        coverImage: updateReportArticleCoverImageAction,
        sections: {
            update: updateReportArticleSectionAction,
            addPart: addReportArticleSectionPartAction,
            removePart: removeReportArticleSectionPartAction,
            cmsParagraph: updateReportArticleParagraphAction,
            cmsImage: updateReportArticleImageAction,
            cmsLink: updateReportArticleLinkAction,
        },
    },
})

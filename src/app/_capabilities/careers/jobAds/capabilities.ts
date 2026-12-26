import {
    countOpenedJobAdAction,
    countShownJobAdsAction,
    createJobAdAction,
    destroyJobAdAction,
    readInactiveJobAdsPageAction,
    readJobAdStatisticsAction,
    updateJobAdAction,
    updateJobAdArticleAction,
    updateJobAdArticleAddSectionAction,
    updateJobAdArticleCmsImageAction,
    updateJobAdArticleCmsLinkAction,
    updateJobAdArticleCmsParagraphAction,
    updateJobAdArticleCoverImageAction,
    updateJobAdArticleReorderSectionsAction,
    updateJobAdArticleSectionAction,
    updateJobAdArticleSectionsAddPartAction,
    updateJobAdArticleSectionsRemovePartAction,
} from './actions'
import { jobAdContract } from '@/services/careers/jobAds/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const jobAdCapabilities = defineCapabilities(jobAdContract, {
    create: createJobAdAction,
    readInactivePage: readInactiveJobAdsPageAction,
    update: updateJobAdAction,
    destroy: destroyJobAdAction,
    countShown: countShownJobAdsAction,
    countOpened: countOpenedJobAdAction,
    readStatistics: readJobAdStatisticsAction,
    article: {
        update: updateJobAdArticleAction,
        addSection: updateJobAdArticleAddSectionAction,
        reorderSections: updateJobAdArticleReorderSectionsAction,
        coverImage: updateJobAdArticleCoverImageAction,
        sections: {
            update: updateJobAdArticleSectionAction,
            addPart: updateJobAdArticleSectionsAddPartAction,
            removePart: updateJobAdArticleSectionsRemovePartAction,
            cmsParagraph: updateJobAdArticleCmsParagraphAction,
            cmsImage: updateJobAdArticleCmsImageAction,
            cmsLink: updateJobAdArticleCmsLinkAction,
        },
    },
})

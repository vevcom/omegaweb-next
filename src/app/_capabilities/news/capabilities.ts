import {
    createNewsAction,
    destroyNewsAction,
    readOldNewsPageAction,
    setNewsPublishedAction,
    updateNewsAction,
    updateNewsAdminLevelVisibilityAction,
    updateNewsArticleAction,
    updateNewsArticleAddSectionAction,
    updateNewsArticleCmsImageAction,
    updateNewsArticleCmsLinkAction,
    updateNewsArticleCmsParagraphAction,
    updateNewsArticleCoverImageAction,
    updateNewsArticleReorderSectionsAction,
    updateNewsArticleSectionAction,
    updateNewsArticleSectionsAddPartAction,
    updateNewsArticleSectionsRemovePartAction,
    updateNewsRegularLevelVisibilityAction,
} from './actions'
import { newsContract } from '@/services/news/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const newsCapabilities = defineCapabilities(newsContract, {
    create: createNewsAction,
    destroy: destroyNewsAction,
    readOldPage: readOldNewsPageAction,
    update: updateNewsAction,
    setPublished: setNewsPublishedAction,
    visibility: {
        updateRegularLevel: updateNewsRegularLevelVisibilityAction,
        updateAdminLevel: updateNewsAdminLevelVisibilityAction,
    },
    article: {
        update: updateNewsArticleAction,
        addSection: updateNewsArticleAddSectionAction,
        reorderSections: updateNewsArticleReorderSectionsAction,
        coverImage: updateNewsArticleCoverImageAction,
        sections: {
            update: updateNewsArticleSectionAction,
            addPart: updateNewsArticleSectionsAddPartAction,
            removePart: updateNewsArticleSectionsRemovePartAction,
            cmsParagraph: updateNewsArticleCmsParagraphAction,
            cmsImage: updateNewsArticleCmsImageAction,
            cmsLink: updateNewsArticleCmsLinkAction,
        },
    },
})

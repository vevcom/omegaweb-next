import {
    createRevueAction,
    destroyRevueAction,
    updateRevueAction,
    updateRevueArticleAction,
    updateRevueArticleAddSectionAction,
    updateRevueArticleCmsImageAction,
    updateRevueArticleCmsLinkAction,
    updateRevueArticleCmsParagraphAction,
    updateRevueArticleCoverImageAction,
    updateRevueArticleReorderSectionsAction,
    updateRevueArticleSectionAction,
    updateRevueArticleSectionsAddPartAction,
    updateRevueArticleSectionsRemovePartAction,
} from './actions'
import { revueContract } from '@/services/revue/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const revueCapabilities = defineCapabilities(revueContract, {
    create: createRevueAction,
    update: updateRevueAction,
    destroy: destroyRevueAction,
    article: {
        update: updateRevueArticleAction,
        addSection: updateRevueArticleAddSectionAction,
        reorderSections: updateRevueArticleReorderSectionsAction,
        coverImage: updateRevueArticleCoverImageAction,
        sections: {
            update: updateRevueArticleSectionAction,
            addPart: updateRevueArticleSectionsAddPartAction,
            removePart: updateRevueArticleSectionsRemovePartAction,
            cmsParagraph: updateRevueArticleCmsParagraphAction,
            cmsImage: updateRevueArticleCmsImageAction,
            cmsLink: updateRevueArticleCmsLinkAction,
        },
    },
})

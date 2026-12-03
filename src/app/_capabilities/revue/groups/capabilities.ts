import {
    addPartToRevueGroupArticleSectionAction,
    createRevueGroupAction,
    destroyRevueGroupAction,
    removePartFromRevueGroupArticleSectionAction,
    updateRevueGroupArticleSectionAction,
    updateRevueGroupCmsImageAction,
    updateRevueGroupAction,
    updateRevueGroupCmsLinkAction,
    updateRevueGroupCmsParagraphAction,
} from './actions'
import { revueGroupContract } from '@/services/revue/groups/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const revueGroupCapabilities = defineCapabilities(revueGroupContract, {
    create: createRevueGroupAction,
    update: updateRevueGroupAction,
    destroy: destroyRevueGroupAction,
    articleSection: {
        update: updateRevueGroupArticleSectionAction,
        addPart: addPartToRevueGroupArticleSectionAction,
        removePart: removePartFromRevueGroupArticleSectionAction,
        cmsParagraph: updateRevueGroupCmsParagraphAction,
        cmsImage: updateRevueGroupCmsImageAction,
        cmsLink: updateRevueGroupCmsLinkAction,
    },
})

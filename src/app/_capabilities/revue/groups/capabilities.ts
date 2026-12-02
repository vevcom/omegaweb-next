import {
    addPartToRevueGroupArticleSectionAction,
    removePartFromRevueGroupArticleSectionAction,
    updateRevueGroupArticleSectionAction,
    updateRevueGroupCmsImageAction,
    updateRevueGroupCmsLinkAction,
    updateRevueGroupCmsParagraphAction,
} from './actions'
import { revueGroupContract } from '@/services/revue/groups/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const revueGroupCapabilities = defineCapabilities(revueGroupContract, {
    articleSection: {
        update: updateRevueGroupArticleSectionAction,
        addPart: addPartToRevueGroupArticleSectionAction,
        removePart: removePartFromRevueGroupArticleSectionAction,
        cmsParagraph: updateRevueGroupCmsParagraphAction,
        cmsImage: updateRevueGroupCmsImageAction,
        cmsLink: updateRevueGroupCmsLinkAction,
    },
})

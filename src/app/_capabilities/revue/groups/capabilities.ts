import {
    addPartToRevueGroupArticleSectionAction,
    addRevueGroupToRevueAction,
    createRevueGroupAction,
    destroyRevueGroupAction,
    readRevueGroupMembersAtOrderAction,
    removeRevueGroupFromRevueAction,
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
    addToRevue: addRevueGroupToRevueAction,
    removeFromRevue: removeRevueGroupFromRevueAction,
    readMembersAtOrder: readRevueGroupMembersAtOrderAction,
    articleSection: {
        update: updateRevueGroupArticleSectionAction,
        addPart: addPartToRevueGroupArticleSectionAction,
        removePart: removePartFromRevueGroupArticleSectionAction,
        cmsParagraph: updateRevueGroupCmsParagraphAction,
        cmsImage: updateRevueGroupCmsImageAction,
        cmsLink: updateRevueGroupCmsLinkAction,
    },
})

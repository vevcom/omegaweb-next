import {
    updateMainRevueInfoAction,
    updateMainRevueInfoAddSectionAction,
    updateMainRevueInfoCmsImageAction,
    updateMainRevueInfoCmsLinkAction,
    updateMainRevueInfoCmsParagraphAction,
    updateMainRevueInfoCoverImageAction,
    updateMainRevueInfoReorderSectionsAction,
    updateMainRevueInfoSectionAction,
    updateMainRevueInfoSectionsAddPartAction,
    updateMainRevueInfoSectionsRemovePartAction,
} from './actions'
import { revueFrontpageContract } from '@/services/revue/frontpage/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const revueFrontpageCapabilities = defineCapabilities(revueFrontpageContract, {
    mainRevueInfo: {
        article: {
            update: updateMainRevueInfoAction,
            addSection: updateMainRevueInfoAddSectionAction,
            reorderSections: updateMainRevueInfoReorderSectionsAction,
            coverImage: updateMainRevueInfoCoverImageAction,
            sections: {
                update: updateMainRevueInfoSectionAction,
                addPart: updateMainRevueInfoSectionsAddPartAction,
                removePart: updateMainRevueInfoSectionsRemovePartAction,
                cmsParagraph: updateMainRevueInfoCmsParagraphAction,
                cmsImage: updateMainRevueInfoCmsImageAction,
                cmsLink: updateMainRevueInfoCmsLinkAction,
            },
        },
    },
})

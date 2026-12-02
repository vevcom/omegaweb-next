import {
    addPartToInterestGroupArticleSectionAction,
    createInterestGroupAction,
    destroyInterestGroupAction,
    migrateInterestGroupAction,
    pensionInterestGroupAction,
    removePartFromInterestGroupArticleSectionAction,
    updateInterestGroupAction,
    updateInterestGroupArticleSectionAction,
    updateInterestGroupCmsImageAction,
    updateInterestGroupCmsLinkAction,
    updateInterestGroupCmsParagraphAction,
    updateSpecialCmsParagraphContentGeneralInfoAction,
} from './actions'
import { interestGroupContract } from '@/services/groups/interestGroups/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const interestGroupCapabilities = defineCapabilities(interestGroupContract, {
    create: createInterestGroupAction,
    update: updateInterestGroupAction,
    destroy: destroyInterestGroupAction,
    migration: {
        migrateGroup: migrateInterestGroupAction,
        pension: pensionInterestGroupAction,
    },
    cmsParagraphs: { updateContent: updateSpecialCmsParagraphContentGeneralInfoAction },
    articleSection: {
        update: updateInterestGroupArticleSectionAction,
        addPart: addPartToInterestGroupArticleSectionAction,
        removePart: removePartFromInterestGroupArticleSectionAction,
        cmsParagraph: updateInterestGroupCmsParagraphAction,
        cmsImage: updateInterestGroupCmsImageAction,
        cmsLink: updateInterestGroupCmsLinkAction,
    },
})

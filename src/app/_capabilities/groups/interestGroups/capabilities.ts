import {
    addPartToInterestGroupArticleSectionAction,
    removePartFromInterestGroupArticleSectionAction,
    updateInterestGroupArticleSectionAction,
    updateInterestGroupCmsImageAction,
    updateInterestGroupCmsLinkAction,
    updateInterestGroupCmsParagraphAction,
} from './actions'
import { interestGroupContract } from '@/services/groups/interestGroups/contract'
import {
    migrateInterestGroupAction,
    pensionInterestGroupAction,
    updateSpecialCmsParagraphContentGeneralInfoAction,
} from '@/services/groups/interestGroups/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const interestGroupCapabilities = defineCapabilities(interestGroupContract, {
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

import {
    addInterestGroupMembersAction,
    addPartToInterestGroupArticleSectionAction,
    createInterestGroupAction,
    destroyInterestGroupAction,
    destroyInterestGroupMembershipAction,
    migrateInterestGroupAction,
    pensionInterestGroupAction,
    removeInterestGroupMembersAction,
    setInterestGroupMemberAdminAction,
    setInterestGroupMemberTitleAction,
    removePartFromInterestGroupArticleSectionAction,
    updateInterestGroupAction,
    updateInterestGroupArticleSectionAction,
    updateInterestGroupCmsImageAction,
    updateInterestGroupCmsLinkAction,
    updateInterestGroupCmsParagraphAction,
    updateInterestGroupSocialIconsAction,
    updateSpecialCmsParagraphContentGeneralInfoAction,
} from './actions'
import { interestGroupContract } from '@/services/groups/interestGroups/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const interestGroupCapabilities = defineCapabilities(interestGroupContract, {
    create: createInterestGroupAction,
    update: updateInterestGroupAction,
    destroy: destroyInterestGroupAction,
    members: {
        addMembers: addInterestGroupMembersAction,
        removeMembers: removeInterestGroupMembersAction,
        setMemberAdmin: setInterestGroupMemberAdminAction,
        setMemberTitle: setInterestGroupMemberTitleAction,
        destroyMembership: destroyInterestGroupMembershipAction,
    },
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
    updateSocialIcons: updateInterestGroupSocialIconsAction,
})

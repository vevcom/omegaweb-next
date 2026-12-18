import {
    updateCommitteeArticleAction,
    updateCommitteeArticleAddSectionAction,
    updateCommitteeArticleCmsImageAction,
    updateCommitteeArticleCmsLinkAction,
    updateCommitteeArticleCmsParagraphAction,
    updateCommitteeArticleCoverImageAction,
    updateCommitteeArticleReorderSectionsAction,
    updateCommitteeArticleSectionAction,
    updateCommitteeArticleSectionsAddPartAction,
    updateCommitteeArticleSectionsRemovePartAction,
} from './actions'
import { committeeContract } from '@/services/groups/committees/contract'
import {
    addCommitteeChatSpaceMembersAction,
    addCommitteeChatSpaceRoomMembersAction,
    createCommitteeChatSpaceRoomAction,
    destroyCommitteeChatSpaceRoomAction,
    migrateCommitteeAction,
    pensionCommitteeAction,
    readCommitteeChatSpaceAddableUsersAction,
    removeCommitteeChatSpaceMembersAction,
    removeCommitteeChatSpaceRoomMembersAction,
    reorderCommitteeMembersAction,
    reorderCommitteesAction,
    updateCommitteeChatSpaceRoomAction,
} from '@/services/groups/committees/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const committeeCapabilities = defineCapabilities(committeeContract, {
    reorder: reorderCommitteesAction,
    reorderMembers: reorderCommitteeMembersAction,
    migration: {
        migrateGroup: migrateCommitteeAction,
        pension: pensionCommitteeAction,
    },
    chatSpace: {
        readAddableUsers: readCommitteeChatSpaceAddableUsersAction,
        addMembers: addCommitteeChatSpaceMembersAction,
        removeMembers: removeCommitteeChatSpaceMembersAction,
        createRoom: createCommitteeChatSpaceRoomAction,
        updateRoom: updateCommitteeChatSpaceRoomAction,
        destroyRoom: destroyCommitteeChatSpaceRoomAction,
        addRoomMembers: addCommitteeChatSpaceRoomMembersAction,
        removeRoomMembers: removeCommitteeChatSpaceRoomMembersAction,
    },
    article: {
        update: updateCommitteeArticleAction,
        addSection: updateCommitteeArticleAddSectionAction,
        reorderSections: updateCommitteeArticleReorderSectionsAction,
        coverImage: updateCommitteeArticleCoverImageAction,
        sections: {
            update: updateCommitteeArticleSectionAction,
            addPart: updateCommitteeArticleSectionsAddPartAction,
            removePart: updateCommitteeArticleSectionsRemovePartAction,
            cmsParagraph: updateCommitteeArticleCmsParagraphAction,
            cmsImage: updateCommitteeArticleCmsImageAction,
            cmsLink: updateCommitteeArticleCmsLinkAction,
        },
    },
})

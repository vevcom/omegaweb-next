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
})

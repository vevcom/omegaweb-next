import { committeeContract } from '@/services/groups/committees/contract'
import {
    addCommitteeChatSpaceMembersAction,
    addCommitteeChatSpaceRoomMembersAction,
    createCommitteeChatSpaceRoomAction,
    destroyCommitteeChatSpaceRoomAction,
    readCommitteeChatSpaceAddableUsersAction,
    removeCommitteeChatSpaceMembersAction,
    removeCommitteeChatSpaceRoomMembersAction,
    updateCommitteeChatSpaceRoomAction,
} from '@/services/groups/committees/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const committeeCapabilities = defineCapabilities(committeeContract, {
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

import { manualChatSpaceContract } from '@/services/manualChat/contract'
import {
    addManualChatSpaceMembersAction,
    addManualChatSpaceRoomMembersAction,
    createManualChatSpaceRoomAction,
    destroyManualChatSpaceRoomAction,
    readManualChatSpaceAddableUsersAction,
    removeManualChatSpaceMembersAction,
    removeManualChatSpaceRoomMembersAction,
    updateManualChatSpaceAction,
    updateManualChatSpaceRoomAction,
} from '@/services/manualChat/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const manualChatSpaceCapabilities = defineCapabilities(manualChatSpaceContract, {
    chatSpace: {
        readAddableUsers: readManualChatSpaceAddableUsersAction,
        addMembers: addManualChatSpaceMembersAction,
        removeMembers: removeManualChatSpaceMembersAction,
        createRoom: createManualChatSpaceRoomAction,
        updateRoom: updateManualChatSpaceRoomAction,
        destroyRoom: destroyManualChatSpaceRoomAction,
        addRoomMembers: addManualChatSpaceRoomMembersAction,
        removeRoomMembers: removeManualChatSpaceRoomMembersAction,
    },
    chatSpaceName: { update: updateManualChatSpaceAction },
})

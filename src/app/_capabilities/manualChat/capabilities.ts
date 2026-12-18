import {
    addManualChatSpaceAdminsAction,
    addManualChatSpaceMembersAction,
    addManualChatSpaceRoomMembersAction,
    createManualChatSpaceAction,
    createManualChatSpaceRoomAction,
    destroyManualChatSpaceAction,
    destroyManualChatSpaceRoomAction,
    readManualChatSpaceAddableUsersAction,
    removeManualChatSpaceAdminsAction,
    removeManualChatSpaceMembersAction,
    removeManualChatSpaceRoomMembersAction,
    updateManualChatSpaceAction,
    updateManualChatSpaceRoomAction,
} from './actions'
import { manualChatSpaceContract } from '@/services/manualChat/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const manualChatSpaceCapabilities = defineCapabilities(manualChatSpaceContract, {
    create: createManualChatSpaceAction,
    addAdmins: addManualChatSpaceAdminsAction,
    removeAdmins: removeManualChatSpaceAdminsAction,
    chatSpace: {
        destroy: destroyManualChatSpaceAction,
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

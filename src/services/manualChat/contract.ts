import { manualChatSpaceAuth } from './auth'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import { defineContract } from '@/services/serviceContract'

export const manualChatSpaceContract = defineContract('manualChatSpaces', {
    chatSpace: chatSpaceContract.implement({
        authorizers: {
            read: manualChatSpaceAuth.read,
            readMembers: manualChatSpaceAuth.read,
            readRooms: manualChatSpaceAuth.read,
            destroy: manualChatSpaceAuth.destroy,
            readAddableUsers: manualChatSpaceAuth.setMembers,
            addMembers: manualChatSpaceAuth.setMembers,
            removeMembers: manualChatSpaceAuth.setMembers,
            createRoom: manualChatSpaceAuth.setRooms,
            updateRoom: manualChatSpaceAuth.setRooms,
            destroyRoom: manualChatSpaceAuth.setRooms,
            addRoomMembers: manualChatSpaceAuth.setRooms,
            removeRoomMembers: manualChatSpaceAuth.setRooms,
        },
    }),
    chatSpaceName: chatSpaceNameContract.implement({ authorizers: { update: manualChatSpaceAuth.update } }),
})

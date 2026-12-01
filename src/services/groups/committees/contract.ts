import { committeeAuth } from './auth'
import { committeeSchemas } from './schemas'
import { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'
import { defineContract } from '@/services/serviceContract'

export const committeeContract = defineContract('committees', {
    chatSpace: chatSpaceContract.implement({
        implementationParams: committeeSchemas.params.chatSpace,
        authorizers: {
            read: committeeAuth.readChatSpace,
            readMembers: committeeAuth.readChatSpace,
            readRooms: committeeAuth.readChatSpace,
            destroy: committeeAuth.destroyChatSpace,
            readAddableUsers: committeeAuth.setChatSpaceMembers,
            addMembers: committeeAuth.setChatSpaceMembers,
            removeMembers: committeeAuth.setChatSpaceMembers,
            createRoom: committeeAuth.setChatSpaceRooms,
            updateRoom: committeeAuth.setChatSpaceRooms,
            destroyRoom: committeeAuth.setChatSpaceRooms,
            addRoomMembers: committeeAuth.setChatSpaceRooms,
            removeRoomMembers: committeeAuth.setChatSpaceRooms,
        },
    }),
})

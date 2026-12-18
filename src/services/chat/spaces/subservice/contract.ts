import { chatSpaceSchemas } from './schemas'
import { defineSubContract, returns } from '@/services/serviceContract'
import type { UserPagingReturn } from '@/services/users/types'

/**
 * A space with its rooms and members, as every owner of spaces offers it. An owner implements it
 * whole in its own contract, with its rule for each entry and the implementation params that name
 * its row.
 */
export const chatSpaceContract = defineSubContract('chatSpace', {
    read: { params: chatSpaceSchemas.params.read },
    readMembers: { params: chatSpaceSchemas.params.readMembers },
    destroy: { params: chatSpaceSchemas.params.destroy },
    readAddableUsers: { params: chatSpaceSchemas.params.readAddableUsers, returns: returns<UserPagingReturn[]>() },
    addMembers: { params: chatSpaceSchemas.params.addMembers, data: chatSpaceSchemas.data.addMembers },
    removeMembers: { params: chatSpaceSchemas.params.removeMembers, data: chatSpaceSchemas.data.removeMembers },
    readRooms: { params: chatSpaceSchemas.params.readRooms },
    createRoom: { params: chatSpaceSchemas.params.createRoom, data: chatSpaceSchemas.data.createRoom },
    updateRoom: { params: chatSpaceSchemas.params.updateRoom, data: chatSpaceSchemas.data.updateRoom },
    destroyRoom: { params: chatSpaceSchemas.params.destroyRoom },
    addRoomMembers: { params: chatSpaceSchemas.params.addRoomMembers, data: chatSpaceSchemas.data.addRoomMembers },
    removeRoomMembers: {
        params: chatSpaceSchemas.params.removeRoomMembers,
        data: chatSpaceSchemas.data.removeRoomMembers,
    },
})

/** A space's own name, which an owner that names its spaces after something else does not offer to change. */
export const chatSpaceNameContract = defineSubContract('chatSpaceName', {
    update: { params: chatSpaceSchemas.params.update, data: chatSpaceSchemas.data.update },
})

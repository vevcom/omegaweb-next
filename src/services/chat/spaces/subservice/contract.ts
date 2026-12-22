import { chatSpaceDataFieldSchemas, chatSpaceParamsFieldSchemas } from './schemas'
import { userReadPageParamsSchema } from '@/services/users/schemas'
import { defineSubContract, returns } from '@/services/serviceContract'
import type { UserPagingReturn } from '@/services/users/types'

const ofSpace = chatSpaceParamsFieldSchemas.pick({ spaceId: true })
const ofRoom = chatSpaceParamsFieldSchemas.pick({ spaceId: true, roomId: true })
const ofPurpose = chatSpaceParamsFieldSchemas.pick({ purpose: true })
const name = chatSpaceDataFieldSchemas.pick({ name: true })
const users = chatSpaceDataFieldSchemas.pick({ userIds: true })

/**
 * A space with its rooms and members, as every owner of spaces offers it. An owner implements it
 * whole in its own contract, with its authorizer for each entry and the implementation params that name
 * its row.
 */
export const chatSpaceContract = defineSubContract('chatSpace', {
    read: { params: ofSpace },
    readMembers: { params: ofSpace },
    destroy: { params: ofSpace },
    readAddableUsers: { params: userReadPageParamsSchema.merge(ofSpace), returns: returns<UserPagingReturn[]>() },
    addMembers: { params: ofSpace, data: users },
    removeMembers: { params: ofSpace, data: users },
    readRooms: { params: ofSpace },
    createRoom: { params: ofSpace, data: chatSpaceDataFieldSchemas.pick({ name: true, isPrivate: true }) },
    updateRoom: { params: ofRoom, data: name },
    destroyRoom: { params: ofRoom },
    addRoomMembers: { params: ofRoom, data: users },
    removeRoomMembers: { params: ofRoom, data: users },
})

/** A space's own name, which an owner that names its spaces after something else does not offer to change. */
export const chatSpaceNameContract = defineSubContract('chatSpaceName', {
    update: { params: ofSpace, data: name },
})

export const chatSpaceInternalContract = defineSubContract('chatSpaceInternal', {
    create: { params: ofPurpose, data: name },
})

/** What `implementChatSpaces` makes for each owner, closing over its purpose. */
export const chatSpaceOwnerInternalContract = defineSubContract('chatSpaceOwnerInternal', {
    create: { data: name },
})

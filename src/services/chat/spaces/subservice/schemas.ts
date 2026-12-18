import { userReadPageParamsSchema } from '@/services/users/schemas'
import { z } from 'zod'

export const chatSpaceDataFieldSchemas = z.object({
    name: z.string().trim().min(1).max(50),
    userIds: z.number().array(),
    isPrivate: z.boolean(),
})

const paramsFieldSchemas = z.object({
    spaceId: z.coerce.number().min(1),
    roomId: z.coerce.number().min(1),
})

const ofSpace = paramsFieldSchemas.pick({ spaceId: true })
const ofRoom = paramsFieldSchemas.pick({ spaceId: true, roomId: true })
const name = chatSpaceDataFieldSchemas.pick({ name: true })
const users = chatSpaceDataFieldSchemas.pick({ userIds: true })

export const chatSpaceSchemas = {
    data: {
        create: name,
        update: name,
        addMembers: users,
        removeMembers: users,
        createRoom: chatSpaceDataFieldSchemas.pick({ name: true, isPrivate: true }),
        updateRoom: name,
        addRoomMembers: users,
        removeRoomMembers: users,
    },
    params: {
        read: ofSpace,
        readMembers: ofSpace,
        update: ofSpace,
        destroy: ofSpace,
        addMembers: ofSpace,
        removeMembers: ofSpace,
        readRooms: ofSpace,
        readAddableUsers: userReadPageParamsSchema.merge(ofSpace),
        createRoom: ofSpace,
        updateRoom: ofRoom,
        destroyRoom: ofRoom,
        addRoomMembers: ofRoom,
        removeRoomMembers: ofRoom,
    },
}

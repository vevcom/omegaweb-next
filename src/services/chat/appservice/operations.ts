import '@ow-server-only'
import { chatAppserviceContract } from './contract'
import { roomMessageEventSchema, roomRedactionEventSchema } from './schemas'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { chatHomeserverToken } from '@/lib/chatSync/constants'
import { defineOperation } from '@/services/serviceOperation'
import type { RoomMessageEvent } from './schemas'

const isEditOfEarlierMessage = (message: RoomMessageEvent) => message.content['m.relates_to']?.rel_type === 'm.replace'

export const chatAppserviceOperations = {
    /**
     * What the homeserver sends the app as its application service: every event in every room, a
     * few at a time. The messages are kept for the chat worker to notify of, without what they say:
     * those in the rooms of the spaces by their room, and those outside every space, in direct
     * messages and group rooms, by the Matrix room they were written in. One that is removed before
     * it is notified of is forgotten. Everything else is let go.
     */
    receiveTransaction: defineOperation(chatAppserviceContract.receiveTransaction, {
        read: false,
        authorizerData: ({ params }) => ({
            provided: params.homeserverToken,
            expected: chatHomeserverToken,
        }),
        operation: async ({ prisma, data }) => {
            const messages = data.events
                .flatMap(event => {
                    const message = roomMessageEventSchema.safeParse(event)
                    return message.success ? [message.data] : []
                })
                .filter(message => !isEditOfEarlierMessage(message))
            const removedEventIds = data.events.flatMap(event => {
                const removal = roomRedactionEventSchema.safeParse(event)
                return removal.success ? removal.data.redacts ?? removal.data.content?.redacts ?? [] : []
            })

            const { ChatSpaceRoom, ChatSpace, ChatRoomMessage } = prisma8Of(prisma).orm.public
            const matrixRoomIds = messages.map(message => message.room_id)
            const [rooms, spaces] = await Promise.all([
                ChatSpaceRoom
                    .where(({ matrixRoomId }) => matrixRoomId.in(matrixRoomIds))
                    .select('id', 'matrixRoomId', 'destroyedAt')
                    .include('space', space => space.select('destroyedAt'))
                    .all(),
                ChatSpace.where(({ matrixRoomId }) => matrixRoomId.in(matrixRoomIds)).select('matrixRoomId').all(),
            ])
            const roomIdOf = new Map(rooms
                .filter(room => room.destroyedAt === null)
                .filter(room => linked('ChatSpaceRoom', room).space.destroyedAt === null)
                .map(room => [room.matrixRoomId, room.id]))
            // A room being destroyed is still a space's, and so is the room a space itself is.
            const ofSpaces = new Set([...rooms, ...spaces].map(room => room.matrixRoomId))

            // The homeserver sends a transaction again until it is taken, so a message may come twice.
            await ChatRoomMessage.createAndCount(messages.flatMap(message => {
                const roomId = roomIdOf.get(message.room_id)
                const isOutsideSpaces = !ofSpaces.has(message.room_id)
                if (roomId === undefined && !isOutsideSpaces) return []
                const mentions = message.content['m.mentions']
                return [{
                    roomId,
                    standaloneMatrixRoomId: isOutsideSpaces ? message.room_id : null,
                    matrixEventId: message.event_id,
                    senderMatrixId: message.sender,
                    mentionedMatrixIds: mentions?.user_ids ?? [],
                    mentionsRoom: mentions?.room ?? false,
                    sentAt: new Date(message.origin_server_ts),
                }]
            }), { onConflict: 'skip' })
            // After the messages are kept, so one removed in the transaction that brought it goes too.
            await ChatRoomMessage
                .where(({ matrixEventId }) => matrixEventId.in(removedEventIds))
                .where({ notifiedAt: null })
                .deleteAndCount()
        },
    }),
} as const

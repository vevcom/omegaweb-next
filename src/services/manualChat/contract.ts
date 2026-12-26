import { manualChatSpaceDataFieldSchemas, manualChatSpaceParamsFieldSchemas } from './schemas'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import { chatSpaceDataFieldSchemas } from '@/services/chat/spaces/subservice/schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const manualChatSpaceAdmin = Require.permission('MANUAL_CHAT_SPACE_ADMIN')

const adminOfTheSpace = manualChatSpaceAdmin.or().custom<{ adminUserIds: number[] }>(
    ({ session, adminUserIds }) => session.user !== null && adminUserIds.includes(session.user.id),
    { errorMessage: 'Du må styre chatområdet for å få tilgang' },
)

const ofSpace = manualChatSpaceParamsFieldSchemas.pick({ spaceId: true })
const users = manualChatSpaceDataFieldSchemas.pick({ userIds: true })

export const manualChatSpaceContract = defineContract('manualChatSpaces', {
    create: {
        data: chatSpaceDataFieldSchemas.pick({ name: true }),
        authorizer: manualChatSpaceAdmin,
    },
    readAll: {
        authorizer: manualChatSpaceAdmin,
    },
    read: {
        params: ofSpace,
        authorizer: adminOfTheSpace,
    },
    readAdministered: {
        params: manualChatSpaceParamsFieldSchemas.pick({ userId: true }),
        authorizer: Require.userId({ errorMessage: 'Bare du selv ser chatområdene du styrer' }),
    },
    addAdmins: {
        params: ofSpace,
        data: users,
        authorizer: manualChatSpaceAdmin,
    },
    removeAdmins: {
        params: ofSpace,
        data: users,
        authorizer: manualChatSpaceAdmin,
    },
    chatSpace: chatSpaceContract.implement({
        authorizers: {
            read: adminOfTheSpace,
            readMembers: adminOfTheSpace,
            readRooms: adminOfTheSpace,
            destroy: manualChatSpaceAdmin,
            readAddableUsers: adminOfTheSpace,
            addMembers: adminOfTheSpace,
            removeMembers: adminOfTheSpace,
            createRoom: adminOfTheSpace,
            updateRoom: adminOfTheSpace,
            destroyRoom: adminOfTheSpace,
            addRoomMembers: adminOfTheSpace,
            removeRoomMembers: adminOfTheSpace,
        },
    }),
    chatSpaceName: chatSpaceNameContract.implement({ authorizers: { update: manualChatSpaceAdmin } }),
})

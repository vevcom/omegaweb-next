import { manualChatSpaceDataFieldSchemas, manualChatSpaceParamsFieldSchemas } from './schemas'
import { texts } from '@/services/chat/texts'
import { chatSpaceContract, chatSpaceNameContract } from '@/services/chat/spaces/subservice/contract'
import { chatSpaceDataFieldSchemas } from '@/services/chat/spaces/subservice/schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const manualChatSpaceAdmin = Require.permission('MANUAL_CHAT_SPACE_ADMIN')

const adminOfTheSpace = manualChatSpaceAdmin.or().custom<{ adminUserIds: number[] }>(
    ({ session, adminUserIds }) => session.user !== null && adminUserIds.includes(session.user.id),
    { errorMessage: texts.mustRunSpace },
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
        authorizer: Require.userId({ errorMessage: texts.spacesYouRunToSee }),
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

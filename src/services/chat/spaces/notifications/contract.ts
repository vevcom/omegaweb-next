import { chatSpaceNotificationDataFieldSchemas, chatSpaceNotificationParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const ofSpace = chatSpaceNotificationParamsFieldSchemas.pick({ spaceId: true })
const spaceName = chatSpaceNotificationDataFieldSchemas.pick({ name: true })

export const chatSpaceNotificationInternalContract = defineSubContract('chatSpaceNotificationsInternal', {
    createChannels: { params: ofSpace, data: spaceName },
    renameChannels: { params: ofSpace, data: spaceName },
    destroyChannels: {
        params: chatSpaceNotificationParamsFieldSchemas.pick({
            mentionsNotificationChannelId: true,
            allNotificationChannelId: true,
        }),
    },
})

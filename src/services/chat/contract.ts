import { Require } from '@/auth/authorizer/Require'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract } from '@/services/serviceContract'

export const chatContract = defineContract('chat', {
    chatNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
    chatDirectAndGroupNotificationChannel: notificationChannelContract.readSpecial.implement({
        authorizer: Require.user(),
    }),
})

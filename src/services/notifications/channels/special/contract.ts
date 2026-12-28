import { Require } from '@/auth/authorizer/Require'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract } from '@/services/serviceContract'

export const specialNotificationChannelContract = defineContract('specialNotificationChannels', {
    readMany: { authorizer: Require.permission('NOTIFICATION_ADMIN') },
    rootNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
})

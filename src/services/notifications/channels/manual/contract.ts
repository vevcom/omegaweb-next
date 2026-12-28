import { Require } from '@/auth/authorizer/Require'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract } from '@/services/serviceContract'

export const manualNotificationChannelContract = defineContract('manualNotificationChannels', {
    create: notificationChannelContract.create.implement({ authorizer: Require.permission('NOTIFICATION_ADMIN') }),
    readMany: notificationChannelContract.readMany.implement({ authorizer: Require.permission('NOTIFICATION_ADMIN') }),
    update: notificationChannelContract.update.implement({ authorizer: Require.permission('NOTIFICATION_ADMIN') }),
    destroy: notificationChannelContract.destroy.implement({ authorizer: Require.permission('NOTIFICATION_ADMIN') }),
    createNotification: notificationChannelContract.createNotification.implement({
        authorizer: Require.permission('NOTIFICATION_ADMIN'),
    }),
})

import { manualNotificationChannelDataFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { notificationChannelParamsFieldSchemas } from '@/services/notifications/channels/subservice/schemas'
import { defineContract } from '@/services/serviceContract'

const visibilityRequirements = manualNotificationChannelDataFieldSchemas.pick({ visibilityRequirements: true })

export const manualNotificationChannelContract = defineContract('manualNotificationChannels', {
    create: {
        data: notificationChannelContract.create.data.extend(visibilityRequirements.shape),
        authorizer: Require.permission('NOTIFICATION_ADMIN'),
    },
    readMany: { authorizer: Require.permission('NOTIFICATION_ADMIN') },
    update: notificationChannelContract.update.implement({ authorizer: Require.permission('NOTIFICATION_ADMIN') }),
    /** Says who has access to the channel. No requirements is every user. */
    updateVisibility: {
        params: notificationChannelParamsFieldSchemas.pick({ id: true }),
        data: visibilityRequirements,
        authorizer: Require.permission('NOTIFICATION_ADMIN'),
    },
    destroy: notificationChannelContract.destroy.implement({ authorizer: Require.permission('NOTIFICATION_ADMIN') }),
    createNotification: notificationChannelContract.createNotification.implement({
        authorizer: Require.permission('NOTIFICATION_ADMIN'),
    }),
})

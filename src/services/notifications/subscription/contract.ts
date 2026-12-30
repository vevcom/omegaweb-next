import { notificationSubscriptionDataFieldSchemas, notificationSubscriptionParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const userIdOrNotificationAdmin = Require.permission('NOTIFICATION_ADMIN').or().userId()
const userAndChannel = notificationSubscriptionParamsFieldSchemas.pick({ userId: true, channelId: true })

export const notificationSubscriptionContract = defineContract('notificationSubscriptions', {
    /** The special and the manual channels the user has access to, with their subscription to each. */
    readChannels: {
        params: notificationSubscriptionParamsFieldSchemas.pick({ userId: true }),
        authorizer: userIdOrNotificationAdmin,
    },
    read: {
        params: notificationSubscriptionParamsFieldSchemas.pick({ userId: true, channelIds: true }),
        authorizer: userIdOrNotificationAdmin,
    },
    update: {
        params: userAndChannel,
        data: notificationSubscriptionDataFieldSchemas.pick({
            email: true,
            emailWeekly: true,
            push: true,
            feed: true,
            includeChildren: true,
        }),
        authorizer: Require.permission('NOTIFICATION_ADMIN').or().userId().ownership<{ hasChannelAccess: boolean }>(
            ({ hasChannelAccess }) => hasChannelAccess,
            { errorMessage: 'Du har ikke tilgang til varslingskanalen' },
        ),
    },
})

export const notificationSubscriptionInternalContract = defineSubContract('notificationSubscriptionsInternal', {
    subscribeByDefault: { params: userAndChannel },
    subscribeNewUser: { params: notificationSubscriptionParamsFieldSchemas.pick({ userId: true }) },
})

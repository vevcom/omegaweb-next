import { browserPushSubscriptionDataFieldSchemas, browserPushSubscriptionParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const browserPushSubscriptionContract = defineContract('browserPushSubscriptions', {
    create: {
        params: browserPushSubscriptionParamsFieldSchemas.pick({
            userId: true,
        }),
        data: browserPushSubscriptionDataFieldSchemas.pick({
            pushServiceUrl: true,
            publicKey: true,
            authSecret: true,
        }),
        authorizer: Require.userId(),
    },
    destroy: {
        params: browserPushSubscriptionParamsFieldSchemas.pick({
            pushServiceUrl: true,
        }),
        authorizer: Require.userId(),
    },
})

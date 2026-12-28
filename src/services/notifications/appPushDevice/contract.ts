import { appPushDeviceDataFieldSchemas, appPushDeviceParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const appPushDeviceContract = defineContract('appPushDevices', {
    create: {
        params: appPushDeviceParamsFieldSchemas.pick({
            userId: true,
        }),
        data: appPushDeviceDataFieldSchemas.pick({
            site: true,
            platform: true,
            token: true,
        }),
        authorizer: Require.userId(),
    },
    destroy: {
        params: appPushDeviceParamsFieldSchemas.pick({
            token: true,
        }),
        authorizer: Require.userId(),
    },
})

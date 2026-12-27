import { omegaquoteDataFieldSchemas, omegaquoteParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

export const omegaquoteContract = defineContract('omegaquotes', {
    create: {
        params: omegaquoteParamsFieldSchemas.pick({
            userPosterId: true,
        }),
        data: omegaquoteDataFieldSchemas.pick({
            quote: true,
            author: true,
        }),
        authorizer: Require.userId().permission('OMEGAQUOTES_USE'),
    },
    newOmegaquoteNotificationChannel: notificationChannelContract.readSpecial.implement({ authorizer: Require.user() }),
    readPage: {
        params: readPageInputSchemaObject(
            omegaquoteParamsFieldSchemas.pick({
                timestamp: true,
                id: true,
            }),
            z.undefined(),
        ),
        authorizer: Require.permission('OMEGAQUOTES_USE'),
    },
})

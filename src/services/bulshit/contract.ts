import { bulshitDataFieldSchemas, bulshitParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { z } from 'zod'

export const bulshitContract = defineContract('bulshit', {
    create: {
        params: bulshitParamsFieldSchemas.pick({
            bulshitPosterId: true,
        }),
        data: bulshitDataFieldSchemas.pick({
            quote: true,
        }),
        authorizer: Require.userId().permission('BULSHIT_WRITE'),
    },
    readPage: {
        params: readPageInputSchemaObject(
            bulshitParamsFieldSchemas.pick({
                id: true,
            }),
            z.undefined()
        ),
        authorizer: Require.permission('BULSHIT_USE'),
    },
})

export const bulshitInternalContract = defineSubContract('bulshitInternal', {
    forgetUser: { params: bulshitParamsFieldSchemas.pick({ userId: true }) },
})

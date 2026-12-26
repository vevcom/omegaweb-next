import { cabinProductDataFieldSchemas, cabinProductParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const cabinProductContract = defineContract('cabinProduct', {
    create: {
        data: cabinProductDataFieldSchemas.pick({
            name: true,
            type: true,
            amount: true,
        }),
        authorizer: Require.permission('CABIN_ADMIN'),
    },
    update: {
        params: cabinProductParamsFieldSchemas.pick({
            id: true,
        }),
        data: cabinProductDataFieldSchemas.pick({
            name: true,
        }),
        authorizer: Require.permission('CABIN_ADMIN'),
    },
    createPrice: {
        params: cabinProductParamsFieldSchemas.pick({
            cabinProductId: true,
        }),
        data: cabinProductDataFieldSchemas.pick({
            description: true,
            price: true,
            cronInterval: true,
            memberShare: true,
            pricePeriodId: true,
        }),
        authorizer: Require.permission('CABIN_ADMIN'),
    },
    updatePrice: {
        params: cabinProductParamsFieldSchemas.pick({
            cabinProductPriceId: true,
        }),
        data: cabinProductDataFieldSchemas.pick({
            description: true,
            price: true,
            cronInterval: true,
            memberShare: true,
        }),
        authorizer: Require.permission('CABIN_ADMIN'),
    },
    destroyPrice: {
        params: cabinProductParamsFieldSchemas.pick({
            cabinProductPriceId: true,
        }),
        authorizer: Require.permission('CABIN_ADMIN'),
    },
    read: {
        params: cabinProductParamsFieldSchemas.pick({
            id: true,
        }),
        authorizer: Require.permission('CABIN_USE'),
    },
    readActive: {
        authorizer: Require.permission('CABIN_USE'),
    },
    readMany: {
        authorizer: Require.permission('CABIN_USE'),
    },
})

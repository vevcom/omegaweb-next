import { Zpn } from '@/lib/fields/zpn'
import { convertAmount } from '@/lib/currency/convert'
import { BookingType } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const cabinProductDataFieldSchemas = z.object({
    type: z.nativeEnum(BookingType),
    amount: Zpn.requiredNumber(z.number().int().min(0), 'Required'),
    name: z.string().min(2),
    description: z.string().min(0).max(20),
    price: Zpn.requiredNumber(z.number().min(0), 'Required')
        .transform((val) => convertAmount(val)),
    cronInterval: Zpn.simpleCronExpression(),
    memberShare: Zpn.requiredNumber(z.number().min(0).max(100), 'Required'),
    pricePeriodId: z.number(),
})

export const cabinProductParamsFieldSchemas = z.object({
    id: z.number(),
    cabinProductId: z.number(),
    cabinProductPriceId: z.number(),
})

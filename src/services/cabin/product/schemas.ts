import { Zpn } from '@/lib/fields/zpn'
import { convertAmount } from '@/lib/currency/convert'
import { BookingType } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const cabinProductDataFieldSchemas = z.object({
    type: z.nativeEnum(BookingType),
    amount: z.number().int().min(0)
        .nullable()
        .refine((amount): amount is number => amount !== null, 'Required'),
    name: z.string().min(2),
    description: z.string().min(0).max(20),
    price: z.number().min(0)
        .nullable()
        .refine((price): price is number => price !== null, 'Required')
        .transform((val) => convertAmount(val)),
    cronInterval: Zpn.simpleCronExpression(),
    memberShare: z.number().min(0).max(100)
        .nullable()
        .refine((memberShare): memberShare is number => memberShare !== null, 'Required'),
    pricePeriodId: z.number(),
})

export const cabinProductParamsFieldSchemas = z.object({
    id: z.number(),
    cabinProductId: z.number(),
})

import { Zpn } from '@/lib/fields/zpn'
import { convertAmount } from '@/lib/currency/convert'
import { BookingType } from '@/prisma-generated-pn-types'
import { z } from 'zod'

const amountMissing = 'Antallet må fylles ut'
const priceMissing = 'Prisen må fylles ut'
const memberShareMissing = 'Medlemsandelen må fylles ut'
const memberShareOutOfRange = 'Medlemsandelen må være mellom 0 og 100'

export const cabinProductDataFieldSchemas = z.object({
    type: z.nativeEnum(BookingType),
    amount: Zpn.requiredNumber(
        z.number({ required_error: amountMissing })
            .int('Antallet må være et heltall')
            .min(0, 'Antallet kan ikke være negativt'),
        amountMissing,
    ),
    name: z.string().min(2, 'Minimum lengde er 2 tegn'),
    description: z.string().min(0).max(20, 'Maks lengde er 20 tegn'),
    price: Zpn.requiredNumber(
        z.number({ required_error: priceMissing }).min(0, 'Prisen kan ikke være negativ'),
        priceMissing,
    ).transform((val) => convertAmount(val)),
    cronInterval: Zpn.simpleCronExpression(),
    memberShare: Zpn.requiredNumber(
        z.number({ required_error: memberShareMissing }).min(0, memberShareOutOfRange).max(100, memberShareOutOfRange),
        memberShareMissing,
    ),
    pricePeriodId: z.number({ required_error: 'Velg en prisperiode' }),
})

export const cabinProductParamsFieldSchemas = z.object({
    id: z.number(),
    cabinProductId: z.number(),
    cabinProductPriceId: z.number(),
})

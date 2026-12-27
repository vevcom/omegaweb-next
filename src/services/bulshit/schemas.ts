import { bulshitOpening } from './constants'
import { z } from 'zod'

const typedOpenings = new RegExp(`^\\s*(${bulshitOpening.replace(' ', '\\s+')}(\\s+|$))+`, 'i')

export const bulshitDataFieldSchemas = z.object({
    quote: z.string()
        .transform(quote => quote.replace(typedOpenings, ''))
        .pipe(z.string().min(1, 'Sitatet kan ikke være tomt')),
})

export const bulshitParamsFieldSchemas = z.object({
    id: z.number(),
    timestamp: z.date(),
    bulshitPosterId: z.number(),
})

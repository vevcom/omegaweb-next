import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

export const eventTagDataFieldSchemas = z.object({
    name: z.string().trim().min(3, 'Navn må ha minst 3 tegn').max(30, 'Navn kan ha maks 30 tegn'),
    description: z.string().max(200, 'Beskrivelse kan ha maks 200 tegn').trim(),
    color: Zpn.rgbColor(),
})

export const eventTagParamsFieldSchemas = z.object({
    id: z.number(),
})

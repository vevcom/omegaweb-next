import { imageDataFieldSchemas } from '@/services/images/subservice/schemas'
import { z } from 'zod'

export const careersTeamPersonDataFieldSchemas = z.object({
    name: z.string().trim().min(1, 'Navnet kan ikke være tomt').max(100, 'Maks lengde er 100 tegn'),
    title: z.string().trim().min(1, 'Tittelen kan ikke være tom').max(100, 'Maks lengde er 100 tegn'),
    email: z.union([
        z.literal('').transform(() => null),
        z.string().trim().toLowerCase().email('Ugyldig e-postadresse')
            .max(200, 'Maks lengde er 200 tegn'),
    ]).nullable(),
    direction: z.enum(['UP', 'DOWN']),
    imageFile: imageDataFieldSchemas.shape.imageFile,
})

export const careersTeamPersonParamsFieldSchemas = z.object({
    personId: z.number(),
    departmentId: z.number(),
})

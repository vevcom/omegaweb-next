import { careerTeamImageExtensions } from './constants'
import { imageFileSchemaOf } from '@/services/images/subservice/schemas'
import { z } from 'zod'

export const careersTeamPersonDataFieldSchemas = z.object({
    name: z.string().trim().min(1, 'Navnet kan ikke være tomt').max(100),
    title: z.string().trim().min(1, 'Tittelen kan ikke være tom').max(100),
    email: z.union([
        z.literal('').transform(() => null),
        z.string().trim().toLowerCase().email()
            .max(200),
    ]).nullable(),
    direction: z.enum(['UP', 'DOWN']),
    imageFile: imageFileSchemaOf(careerTeamImageExtensions),
})

export const careersTeamPersonParamsFieldSchemas = z.object({
    personId: z.number(),
    departmentId: z.number(),
})

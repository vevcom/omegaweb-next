import { z } from 'zod'

export const applicationDataFieldSchemas = z.object({
    text: z.string().trim().min(
        1, { message: 'Søknadsteksten kan ikke være tom.' }
    ).max(
        1000, { message: 'Søknadsteksten kan ikke være lengre enn 1000 tegn.' }
    ),
    priority: z.literal('UP').or(z.literal('DOWN'))
})

export const applicationParamsFieldSchemas = z.object({
    userId: z.number(),
    committeeParticipationId: z.number(),
    periodId: z.number(),
})

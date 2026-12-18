import { z } from 'zod'

export const committeeParticipationParamsFieldSchemas = z.object({
    participationId: z.number(),
    committeeId: z.number(),
})

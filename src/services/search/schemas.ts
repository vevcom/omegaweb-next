import { searchCategoryNames, searchMaxLength } from './constants'
import { z } from 'zod'

export const searchParamsFieldSchemas = z.object({
    query: z.string().trim().max(searchMaxLength),
    limit: z.number().int().min(1)
        .optional(),
    category: z.enum(searchCategoryNames).optional(),
})

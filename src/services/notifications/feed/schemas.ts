import { maxPageSize } from '@/lib/paging/constants'
import { z } from 'zod'

export const feedParamsFieldSchemas = z.object({
    userId: z.number(),
    notificationId: z.number(),
})

export const feedDataFieldSchemas = z.object({
    notificationIds: z.number().array().min(1).max(maxPageSize),
})

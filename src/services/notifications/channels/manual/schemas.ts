import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { z } from 'zod'

export const manualNotificationChannelDataFieldSchemas = z.object({
    visibilityRequirements: visibilityRequirementsSchema,
})

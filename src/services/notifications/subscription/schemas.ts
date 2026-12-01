import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

// The form that saves a subscription still posts FormData, so its booleans are read from checkboxes.
export const notificationSubscriptionDataFieldSchemas = z.object({
    email: Zpn.checkboxOrBoolean({ label: 'E-post' }),
    emailWeekly: Zpn.checkboxOrBoolean({ label: 'Ukentlig e-post' }),
    push: Zpn.checkboxOrBoolean({ label: 'Push-varsel' }),
    // Whether the user's own rows for the channels under it are dropped, so those follow this one.
    includeChildren: Zpn.checkboxOrBoolean({ label: 'Underkanaler' }).default(false),
})

export const notificationSubscriptionParamsFieldSchemas = z.object({
    userId: z.number(),
    channelId: z.number(),
    channelIds: z.array(z.number()).optional(),
})

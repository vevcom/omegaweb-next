import { z } from 'zod'

export const statusParamsFieldSchemas = z.object({
    /** What the caller gives for the status key, and null when they give none. */
    key: z.string().nullable(),
    /** Whether a user is signed in, who may have the role by a group. Said wrongly, it only refuses them. */
    hasUser: z.boolean(),
    name: z.string(),
})

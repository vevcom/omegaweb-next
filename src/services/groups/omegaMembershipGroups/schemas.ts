import { OmegaMembershipLevel } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const omegaMembershipGroupDataFieldSchemas = z.object({
    order: z.number()
        .int()
        .min(1)
        .nullable()
        .refine((order): order is number => order !== null, 'Required'),
})

export const omegaMembershipGroupParamsFieldSchemas = z.object({
    id: z.number(),
    userId: z.number(),
    omegaMembershipLevel: z.nativeEnum(OmegaMembershipLevel),
    /**
     * When set, a user who already sits at the wanted level or a higher one is left alone.
     */
    onlyUpgrade: z.boolean().default(false),
})

/** The user to move, the level to move them to and whether only an upgrade is wanted. */
export const omegaMembershipUserLevelParamsSchema = omegaMembershipGroupParamsFieldSchemas.pick({
    userId: true,
    omegaMembershipLevel: true,
    onlyUpgrade: true,
})

import { z } from 'zod'

const visibilityConditionSchema = z.object({
    groupId: z.number().int(),
    order: z.number().int().min(0).nullable(),
    onlyActive: z.boolean(),
    onlyAdmins: z.boolean(),
})

/**
 * Exported so services that take a visibility as part of their own input - rather than through
 * visibilityOperations.update - can compose it into their schemas.
 */
export const visibilityRequirementsSchema = z.array(
    z.object({
        conditions: z.array(visibilityConditionSchema)
    })
)

const NO_ADMINISTRATORS = 'Du må velge hvem som kan administrere'

/** No requirements would let everyone administer, and a requirement with no group no one but the site-wide permission. */
const adminRequirementsSchema = z.array(
    z.object({
        conditions: z.array(visibilityConditionSchema).min(1, NO_ADMINISTRATORS)
    })
).min(1, NO_ADMINISTRATORS)

export const visibilityDataFieldSchemas = z.object({
    requirements: visibilityRequirementsSchema,
    visibilityRegularRequirements: visibilityRequirementsSchema,
    visibilityAdminRequirements: visibilityRequirementsSchema,
})

export const visibilityAdminLevelDataFieldSchemas = z.object({
    requirements: adminRequirementsSchema,
})

export const visibilityParamsFieldSchemas = z.object({
    visibilityId: z.number(),
    visibilityRegularId: z.number(),
    visibilityAdminId: z.number(),
})

import { Zpn } from '@/lib/fields/zpn'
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

const dataFieldSchemas = z.object({
    requirements: Zpn.json({
        label: 'Synlighet',
        schema: visibilityRequirementsSchema,
    }),
})

const paramsFieldSchemas = z.object({
    visibilityId: z.number()
})

const requirements = dataFieldSchemas.pick({
    requirements: true,
})

const adminRequirements = z.object({
    requirements: Zpn.json({
        label: 'Synlighet',
        schema: adminRequirementsSchema,
    }),
})

const visibilityId = paramsFieldSchemas.pick({
    visibilityId: true,
})

export const visibilitySchemas = {
    data: {
        createWithRequirements: requirements,
        update: requirements,
        updateAdminLevel: adminRequirements,
    },
    params: {
        destroy: visibilityId,
        update: visibilityId,
    },
}

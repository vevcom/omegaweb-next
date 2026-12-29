import '@ow-server-only'
import { visibilityContract, visibilityInternalContract } from './contract'
import { conditionKey } from './conditionKey'
import { withRequirements } from './withRequirements'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineSubOperation } from '@/services/serviceOperation'
import type { visibilityRequirementsSchema } from './schemas'
import type { VisibilityCondition } from './types'
import type { Contract } from '@/prisma8-generated/contract.d'
import type { CreateInput } from '@prisma/orm-postgres/orm-client'
import type { z } from 'zod'

export const visibilityOperations = {
    create: defineSubOperation(visibilityInternalContract.create, {
        read: false,
        operation: ({ prisma }) =>
            prisma8Of(prisma).orm.public.Visibility.create({})
    }),

    /**
     * Creates a visibility that is restricted from the start. Prefer this over create when the
     * caller already knows the requirements: a visibility with no requirements is vacuously true in
     * checkVisibility, so anything created empty is open to everyone until it is updated.
     */
    createWithRequirements: defineSubOperation(visibilityInternalContract.createWithRequirements, {
        read: false,
        operation: ({ prisma, data }) =>
            prisma8Of(prisma).orm.public.Visibility.create({
                requirements: requirements => requirementRows(data.requirements).map(row => requirements.create(row)),
            })
    }),

    destroy: defineSubOperation(visibilityInternalContract.destroy, {
        read: false,
        operation: ({ prisma, params }) =>
            orNotFound(prisma8Of(prisma).orm.public.Visibility.whereUnique({ id: params.visibilityId }).deleteFirst())
    }),

    /**
     * Makes the requirements of a visibility the ones given. Requirements that are the same as the
     * stored ones are left as they are, so that saving something else along with them writes nothing here.
     */
    update: defineSubOperation(visibilityContract.update, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const { Visibility, VisibilityRequirement } = prisma8Of(prisma).orm.public
            const { requirements: stored, ...visibility } = await Visibility
                .with(withRequirements)
                .whereUnique({ id: params.visibilityId })
                .firstOrThrow()
            if (sameRequirements(stored, data.requirements)) return visibility

            // The conditions go with their requirement by cascade.
            await VisibilityRequirement.where({ visibilityId: params.visibilityId }).deleteAndCount()
            return await orNotFound(Visibility.whereUnique({ id: params.visibilityId }).updateFirst({
                requirements: requirements => requirementRows(data.requirements).map(row => requirements.create(row)),
            }))
        }
    }),
} as const

/**
 * Drops conditions that say the same, so that a requirement listing the same group twice does not
 * collide on the unique indexes of a requirement's conditions.
 */
function dedupeConditions(conditions: VisibilityCondition[]): VisibilityCondition[] {
    return Array.from(new Map(conditions.map(condition => [conditionKey(condition), condition])).values())
}

/** Shared by update and createWithRequirements so the two cannot drift apart. */
function requirementRows(requirements: z.infer<typeof visibilityRequirementsSchema>): RequirementRow[] {
    return requirements.map(requirement => {
        const rows = dedupeConditions(requirement.conditions).map(({ groupId, order, onlyActive, onlyAdmins }) => ({
            groupId,
            order,
            onlyActive,
            onlyAdmins,
        }))
        // A nested `create` refuses an empty list.
        return { conditions: conditions => (rows.length ? [conditions.create(rows)] : []) }
    })
}

type RequirementRow = Pick<CreateInput<Contract, 'VisibilityRequirement', 'public'>, 'conditions'>

/** Whether the requirements given are the ones stored, whatever order they and their conditions come in. */
function sameRequirements(
    stored: { conditions: VisibilityCondition[] }[],
    given: z.infer<typeof visibilityRequirementsSchema>,
) {
    const keysOf = (requirements: { conditions: VisibilityCondition[] }[]) => requirements
        .map(requirement => Array.from(new Set(requirement.conditions.map(conditionKey))).sort().join(','))
        .sort()
    const storedKeys = keysOf(stored)
    const givenKeys = keysOf(given)
    return storedKeys.length === givenKeys.length && storedKeys.every((key, index) => key === givenKeys[index])
}

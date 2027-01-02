import type { visibilityRequirementsSchema } from './schemas'
import type { VisibilityCondition } from './types'
import type { z } from 'zod'

export const visibilityLib = {
    conditionKey,
    buildRequirementsCreateInput,
    sameRequirements,
} as const

/** The same for two conditions exactly when they let in the same memberships. */
function conditionKey(condition: VisibilityCondition) {
    return `${condition.groupId}-${condition.order ?? 'any'}-${condition.onlyActive}-${condition.onlyAdmins}`
}

/**
 * Drops conditions that say the same, so that a requirement listing the same group twice does not
 * collide on the unique indexes of a requirement's conditions.
 */
function dedupeConditions(conditions: VisibilityCondition[]): VisibilityCondition[] {
    return Array.from(new Map(conditions.map(condition => [conditionKey(condition), condition])).values())
}

/** Shared by update and createWithRequirements so the two cannot drift apart. */
function buildRequirementsCreateInput(requirements: z.infer<typeof visibilityRequirementsSchema>) {
    return requirements.map(requirement => ({
        conditions: {
            create: dedupeConditions(requirement.conditions).map(({ groupId, order, onlyActive, onlyAdmins }) => ({
                groupId,
                order,
                onlyActive,
                onlyAdmins,
            }))
        }
    }))
}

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

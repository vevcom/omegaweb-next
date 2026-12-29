import type { VisibilityCondition } from './types'

export const visibilityLib = {
    conditionKey,
} as const

/** The same for two conditions exactly when they let in the same memberships. */
function conditionKey(condition: VisibilityCondition) {
    return `${condition.groupId}-${condition.order ?? 'any'}-${condition.onlyActive}-${condition.onlyAdmins}`
}

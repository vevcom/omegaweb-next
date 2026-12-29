import '@ow-server-only'
import { logStatement } from '@/prisma/logStatement'
import type { SqlMiddleware } from '@prisma/orm-postgres/family-runtime'

const stateKey = Symbol('queryLog')

/** Logs each statement of Prisma 8. */
export const queryLogOfPrisma8: SqlMiddleware = {
    name: 'queryLog',
    familyId: 'sql',
    beforeEncode({ sql }, context) {
        context.state(stateKey).sql = sql
    },
    activityEnded(activity, result, context) {
        if (result.kind !== 'statement') return Promise.resolve()
        const { sql } = context.state(stateKey)
        if (typeof sql === 'string') logStatement(sql, result.latencyMs)
        return Promise.resolve()
    },
}

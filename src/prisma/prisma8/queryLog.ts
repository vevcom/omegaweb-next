import '@ow-server-only'
import logger from '@/lib/logger'
import type { SqlMiddleware } from '@prisma/orm-postgres/family-runtime'

const stateKey = Symbol('queryLog')

/** Logs each statement of Prisma 8 as `client.ts` logs those of Prisma 7. */
export const queryLogOfPrisma8: SqlMiddleware = {
    name: 'queryLog',
    familyId: 'sql',
    beforeEncode({ sql }, context) {
        context.state(stateKey).sql = sql
    },
    activityEnded(activity, result, context) {
        if (result.kind !== 'statement') return Promise.resolve()
        const { sql } = context.state(stateKey)
        const entry = { query: sql, duration: result.latencyMs }
        if (typeof sql === 'string' && sql.includes('SELECT')) logger.silly('Prisma', entry)
        else logger.debug('Prisma', entry)
        return Promise.resolve()
    },
}

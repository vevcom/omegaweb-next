import '@ow-server-only'
import logger from '@/lib/logger'

/** A SELECT is logged as silly, since they are an unreasonable amount. */
export function logStatement(sql: string, duration: number | undefined) {
    const entry = { query: sql, duration }
    if (sql.includes('SELECT')) logger.silly('Prisma', entry)
    else logger.debug('Prisma', entry)
}

import '@ow-server-only'
import { workerHeartbeat } from './constants'
import { LOAD_MINUTES, readLastErrors, readLoad } from '@/services/operationUse'
import { redisUrl } from '@/lib/redisSharedCache'
import { SharedCache } from '@/lib/sharedCache'
import { prisma } from '@/prisma-pn-client-instance'
import { checksOf, defineStatus } from '@vevcom/status'
import { z } from 'zod'
import { readdir } from 'fs/promises'

export const databaseStatus = defineStatus({ name: 'database', title: 'Database' }, checksOf({
    connection: {
        check: async () => {
            await asked(prisma.$queryRaw`SELECT 1`)
        },
    },
    migrations: {
        check: async () => {
            const [migrations, applied] = await Promise.all([readMigrations(), asked(readAppliedMigrations())])
            const missing = migrations.filter(migration => !applied.has(migration))
            return missing.length > 0 ? { degraded: `Not applied: ${missing.join(', ')}` } : undefined
        },
    },
}))

/** The Redis of the shared cache. The site runs without it, only slower. */
export const cacheStatus = defineStatus({ name: 'cache', title: 'Mellomlager' }, checksOf({
    redis: {
        isUsed: redisUrl !== undefined,
        check: async () => {
            const cache = SharedCache.inForce()
            if (!cache) throw new Error('The process has begun no shared cache')
            await cache.assertAnswers()
        },
    },
}))

export const workersStatus = defineStatus({ name: 'workers', title: 'Bakgrunnsarbeid' }, checksOf({
    heartbeat: {
        check: async () => {
            const heartbeat = await asked(prisma.workerHeartbeat.findUnique({ where: { id: 1 } }))
            if (!heartbeat) throw new Error('The workers have never said that they are alive')
            const silentMs = Date.now() - heartbeat.beatAt.getTime()
            if (silentMs <= workerHeartbeat.silentLimitMs) return
            throw new Error(`The workers have not said that they are alive for ${Math.round(silentMs / 1000)} s`)
        },
    },
}))

/**
 * This and the errors are of the pod that answers alone. The title of the errors does not say so, since the status page
 * keeps those it is given and so gathers them from every pod.
 */
export const loadStatus = defineStatus({ name: 'load', title: `Bruk de siste ${LOAD_MINUTES} minuttene, i én av podene` }, {
    type: 'numbers',
    read: () => Promise.resolve(readLoad()),
})

export const errorsStatus = defineStatus({ name: 'errors', title: 'Siste feil i tjenestene' }, {
    type: 'lines',
    read: () => Promise.resolve(readLastErrors()),
})

/** What the database answers. Why it did not is told by the kind alone, since the message may name its host and user. */
async function asked<Answer>(answer: Promise<Answer>): Promise<Answer> {
    return answer.catch((error: unknown) => {
        throw new Error(`The database did not answer: ${kindOf(error)}`)
    })
}

const driverErrorSchema = z.object({
    meta: z.object({
        driverAdapterError: z.object({ cause: z.object({ kind: z.string(), originalCode: z.string().optional() }) }),
    }),
})

/** The driver says it in `meta`, but for a connection refused at a host with several addresses, which has a code alone. */
function kindOf(error: unknown): string {
    const { data } = driverErrorSchema.safeParse(error)
    if (data) {
        const { kind, originalCode } = data.meta.driverAdapterError.cause
        return originalCode ? `${kind} ${originalCode}` : kind
    }
    if (!(error instanceof Error)) return 'unknown'
    return 'code' in error ? String(error.code) : error.name
}

/** The migrations of the code that runs, which the production image has a copy of. */
async function readMigrations() {
    const entries = await readdir('src/prisma/migrations', { withFileTypes: true })
    return entries.filter(entry => entry.isDirectory()).map(entry => entry.name)
}

/** The database may have more than the code, as after a rollback. */
async function readAppliedMigrations() {
    const rows = await prisma.$queryRaw<{ name: string }[]>`
        SELECT migration_name AS name FROM _prisma_migrations
        WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
    `
    return new Set(rows.map(row => row.name))
}

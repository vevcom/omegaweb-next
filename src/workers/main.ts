import '@ow-server-only'
import { workers } from './definitions'
import { prisma } from '@/prisma-pn-client-instance'
import { MailHandler } from '@/services/mail/send/mailHandler'
import { loadDomainConfig } from '@/lib/sites/loadDomainConfig'
import logger from '@/lib/logger'
import { RedisSharedCache, redisUrl } from '@/lib/redisSharedCache'
import { SharedCache } from '@/lib/sharedCache'
import { workerHeartbeat } from '@/services/status/constants'
import { statusOperations } from '@/services/status/operations'
import { oneAtATime } from '@vevcom/status'
import { writeFile } from 'fs/promises'
import type { Worker, WorkerName } from './types'

/**
 * Rewritten every `workerHeartbeat.intervalMs` while no tick has gone MAX_TICK_MS without progress. The worker's
 * liveness probe (deploy/base/worker.yaml) restarts the container once it goes stale, which catches
 * a tick stuck on a call that never returns as well as a blocked event loop. The database is told as often, for the
 * status of the site, which cannot read the file.
 */
const HEARTBEAT_FILE = '/tmp/worker-heartbeat'
const MAX_TICK_MS = 10 * 60 * 1000

/**
 * Runs the workers side by side in this process until it receives SIGTERM or SIGINT. Each one
 * calls its `tick`, then waits its `intervalMs` before the next unless the tick says there may be
 * more work waiting. A tick that throws (including on the database being unreachable, e.g. while
 * the schema is being reset in dev) is logged and that worker goes on, rather than the process
 * dying.
 *
 * A stop signal lets every worker finish its current tick and cuts the waits short, so the process
 * exits right away however long the intervals are.
 */
async function runWorkers(selected: Worker[]) {
    let stopping = false
    const wakeUps = new Set<() => void>()

    // The timer must also be cleared on wake-up - a pending timeout keeps the node process alive
    // long after the loops have exited.
    const sleep = (ms: number) => new Promise<void>(resolve => {
        let timeout: ReturnType<typeof setTimeout> | undefined = undefined
        const wakeUp = () => {
            clearTimeout(timeout)
            wakeUps.delete(wakeUp)
            resolve()
        }
        timeout = setTimeout(wakeUp, ms)
        wakeUps.add(wakeUp)
    })

    const lastProgressAt = new Map<string, number>()

    async function loop({ name, intervalMs, tick }: Worker) {
        logger.info(`${name} started`)
        while (!stopping) {
            const progress = () => lastProgressAt.set(name, Date.now())
            progress()
            try {
                if (await tick(progress)) continue
            } catch (error) {
                logger.error(`${name} tick failed: ${error}`)
            } finally {
                lastProgressAt.delete(name)
            }
            if (!stopping) await sleep(intervalMs)
        }
        logger.info(`${name} stopped`)
    }

    // Those that hang would otherwise pile up until they held every connection to the database.
    const recordHeartbeat = oneAtATime(() => statusOperations.internal.recordWorkerHeartbeat.internalCall({}))

    async function beat() {
        const stuck = Array.from(lastProgressAt).filter(([, progressAt]) => Date.now() - progressAt > MAX_TICK_MS)
        if (stuck.length > 0) {
            logger.error(`Workers stopped their heartbeat, since a tick has stopped making progress: ${
                stuck.map(([name]) => name).join(', ')
            }`)
            return
        }
        await writeFile(HEARTBEAT_FILE, String(Date.now())).catch((error: unknown) => {
            logger.error(`Workers failed to write their heartbeat: ${error}`)
        })
        // Not awaited, so a database that is away holds back neither the file nor the start.
        recordHeartbeat().catch((error: unknown) => {
            logger.error(`Workers failed to record their heartbeat in the database: ${error}`)
        })
    }

    (['SIGTERM', 'SIGINT'] as const).forEach(signal => {
        process.on(signal, () => {
            logger.info(`Workers received ${signal} - finishing current ticks before exiting`)
            stopping = true
            wakeUps.forEach(wakeUp => wakeUp())
        })
    })

    await beat()
    const heartbeat = setInterval(() => void beat(), workerHeartbeat.intervalMs)

    await Promise.all(selected.map(loop))
    clearInterval(heartbeat)
    await prisma.$disconnect()
}

function isWorkerName(name: string): name is WorkerName {
    return Object.hasOwn(workers, name)
}

/**
 * Entrypoint for the worker container (`npm run worker`). Runs the workers defined in
 * definitions.ts that are named as arguments, or all of them when none are named - so one of them
 * can be given a container of its own by naming it there and leaving it out of the other.
 */
async function main() {
    loadDomainConfig()
    const requested = process.argv.slice(2)
    const unknown = requested.filter(name => !isWorkerName(name))
    if (unknown.length > 0) {
        throw new Error(`Unknown worker(s): ${unknown.join(', ')}. Known: ${Object.keys(workers).join(', ')}`)
    }
    const names = requested.length > 0 ? requested.filter(isWorkerName) : Object.keys(workers).filter(isWorkerName)
    // It only tells the app's processes of what the workers write. A cache of the worker's own would not hear of what
    // they write, so with no Redis it has none.
    if (redisUrl) RedisSharedCache.beginForProcess(redisUrl, null)
    try {
        await runWorkers(names.map(name => workers[name]))
    } finally {
        // Their connections would keep the process alive.
        SharedCache.stopForProcess()
        await MailHandler.closeIfMade()
    }
}

main().catch((error: unknown) => {
    logger.error(`Workers crashed: ${error}`)
    process.exitCode = 1
})

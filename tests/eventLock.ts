import { prisma } from '@/prisma-pn-client-instance'
import { lockEvent } from '@/services/events/registration/queue'

/** Holds the event's lock while the function runs, so that what waits for it can be lined up, first come first through. */
export async function whileLocked<Result>(eventId: number, run: () => Promise<Result>) {
    return await prisma.$transaction(async tx => {
        await lockEvent(tx, eventId)
        return await run()
    }, { timeout: 20_000 })
}

/** Waits until so many queries of this file's database wait for a lock, and throws when they do not in four seconds. */
export async function queriesWaitForALock(count: number) {
    const deadline = Date.now() + 4000
    while (Date.now() < deadline) {
        const [{ waiting }] = await prisma.$queryRaw<{ waiting: number }[]>`
            SELECT count(*)::int AS waiting FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`
        if (waiting >= count) return
        await new Promise(resolve => setTimeout(resolve, 20))
    }
    throw new Error(`Fewer than ${count} queries came to wait for a lock`)
}

/** What became of a promise, so that one left waiting for a lock is no unhandled rejection. */
export function settled<Result>(promise: Promise<Result>) {
    return promise.then(
        value => ({ ok: true as const, value }),
        (error: unknown) => ({ ok: false as const, error }),
    )
}

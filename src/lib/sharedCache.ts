import '@ow-server-only'
import { WritesTold } from '@/lib/localCache'
import logger from '@/lib/logger'
import { addSeenByAnAnswer, onTablesWritten, watchTablesRead } from '@/prisma/tableWatch/watch'
import { AsyncLocalStorage } from 'async_hooks'
import { isDeepStrictEqual, types } from 'util'
import type { Tables } from '@/prisma/tableWatch/tablesOfQuery'
import type { TablesSeen } from '@/prisma/tableWatch/watch'

/**
 * How many answers a {@link MapSharedCache} keeps before it drops the least recently used. An answer of the
 * reads shared today weighs 0.1 to 1.2 kB as JSON on the seeded database, so a full cache holds a few megabytes.
 */
export const SHARED_CACHE_SIZE = 1000

/**
 * How long an answer is given at most, from when its read began. It bounds what no watcher in this process sees: a
 * write by the worker or by another process of the app, and a read whose answer changes with the clock.
 */
export const SHARED_CACHE_TIME_LIMIT_MS = 60 * 1000

type SharedCacheState = {
    cache?: SharedCache,
    stopListening?: () => void,
    noneInForce: AsyncLocalStorage<true>,
}

/** One for the process, hung on `globalThis`, as the watcher of the tables is. */
const stateKey = Symbol.for('omegaweb.sharedCache')
const processWide: typeof globalThis & { [stateKey]?: SharedCacheState } = globalThis
const state = processWide[stateKey] ??= { noneInForce: new AsyncLocalStorage() }

/**
 * Remembers across requests what the reads that say `shared: true` answered. The process begins one when it starts,
 * and with none begun nothing is shared. It is asked after the authorizer and the ownership check have run and is not
 * told whom the call is for, so one who may not read is refused also when the answer is kept.
 *
 * An answer is given until a table its read read is written, by whatever in the process, and for
 * {@link SHARED_CACHE_TIME_LIMIT_MS} at most.
 */
export abstract class SharedCache {
    /**
     * A new cache of this kind is the one of the process from now on. `next dev` begins one when it starts and not when
     * this module is edited, so an edit here takes a restart to be in force.
     */
    public static beginForProcess(this: new () => SharedCache): void {
        const cache = new this()
        state.stopListening?.()
        state.stopListening = onTablesWritten(tables => cache.tell(tables))
        state.cache = cache
    }

    /** The cache of the process, and none in what writes, see {@link withNoneInForce}. */
    public static inForce(): SharedCache | undefined {
        return state.noneInForce.getStore() ? undefined : state.cache
    }

    /** Runs the callback with no shared cache in force. The one of the process is still told of what it writes. */
    public static withNoneInForce<Result>(callback: () => Result): Result {
        return state.noneInForce.run(true, callback)
    }

    /**
     * A copy of the answer kept for the key and what was asked of it, compared by value, or `read` run and its answer
     * kept, where it may be. One that read no table, tables that cannot be told or another system is not kept, nor one
     * that is no plain data. Those who ask while it runs share it, but not its failure. The read that asked has the
     * tables of the answer too.
     */
    public abstract remember<Answer>(
        key: SharedCacheKey<Answer>,
        read: () => Promise<NoInfer<Answer>>,
        asked: unknown,
    ): Promise<Answer>

    /** Tells of a write to the tables, after which no answer that read one of them is given. */
    protected abstract tell(tables: Tables): void
}

/** What a shared cache is asked for, which is an operation. It holds the answers of each cache, and so knows their type. */
export class SharedCacheKey<Answer> {
    public readonly answers = new WeakMap<SharedCache, Set<KeptAnswer<Answer>>>()
}

type KeptAnswer<Answer> = {
    asked: unknown,
    answer: Promise<SharedAnswer<Answer>>,
    /** How many writes had been told of when the read began. */
    readAfter: number,
    readAt: number,
    seen: TablesSeen,
    hasEnded: boolean,
    forget: () => void,
}

/** Keeps its answers in the memory of the process, {@link SHARED_CACHE_SIZE} of them at most. */
export class MapSharedCache extends SharedCache {
    private readonly writes = new WritesTold()
    /** Of every key, the most recently used last. */
    private readonly kept = new Set<Pick<KeptAnswer<unknown>, 'forget'>>()
    private readonly warnedOf = new WeakSet<object>()

    public async remember<Answer>(
        key: SharedCacheKey<Answer>,
        read: () => Promise<NoInfer<Answer>>,
        asked: unknown,
    ): Promise<Answer> {
        if (!isPlainData(asked)) {
            this.warnOf(key, 'was asked with')
            return await read()
        }
        const answers = key.answers.get(this) ?? new Set()
        key.answers.set(this, answers)
        // A copy, since the read is handed what was asked and may change it.
        const askedAsItWas: unknown = structuredClone(asked)
        const readAndKeep = () => this.readAndKeep(key, answers, read, askedAsItWas)

        const kept = Array.from(answers).find(answer => isDeepStrictEqual(answer.asked, askedAsItWas))
        if (!kept) return await readAndKeep()
        if (!this.isUsable(kept)) {
            this.drop(kept)
            return await readAndKeep()
        }

        this.putLast(kept)
        try {
            return (await kept.answer).given()
        } catch {
            return await readAndKeep()
        } finally {
            addSeenByAnAnswer(kept.seen)
        }
    }

    protected tell(tables: Tables) {
        this.writes.tell(tables)
    }

    private async readAndKeep<Answer>(
        key: SharedCacheKey<Answer>,
        answers: Set<KeptAnswer<Answer>>,
        read: () => Promise<Answer>,
        asked: unknown,
    ) {
        const readAfter = this.writes.count
        const readAt = Date.now()
        const { result, seen } = watchTablesRead(read)
        const kept: KeptAnswer<Answer> = {
            asked,
            answer: result.then(answer => new SharedAnswer(answer)),
            readAfter,
            readAt,
            seen,
            hasEnded: false,
            forget: () => answers.delete(kept),
        }
        answers.add(kept)
        this.putLast(kept)

        try {
            const answer = await kept.answer
            kept.hasEnded = true
            if (!answer.isPlainData) this.warnOf(key, 'answered with')
            if (!answer.isPlainData || seen.tables === 'unknown' || seen.readOutsideTheDatabase) this.drop(kept)
            return answer.given()
        } catch (error) {
            this.drop(kept)
            throw error
        } finally {
            addSeenByAnAnswer(seen)
        }
    }

    private isUsable(kept: KeptAnswer<unknown>) {
        return Date.now() - kept.readAt < SHARED_CACHE_TIME_LIMIT_MS && this.writes.leaveUsable(kept)
    }

    private putLast(kept: KeptAnswer<unknown>) {
        this.kept.delete(kept)
        this.kept.add(kept)
        if (this.kept.size <= SHARED_CACHE_SIZE) return
        const { value: leastRecentlyUsed } = this.kept.values().next()
        if (leastRecentlyUsed) this.drop(leastRecentlyUsed)
    }

    private drop(kept: Pick<KeptAnswer<unknown>, 'forget'>) {
        this.kept.delete(kept)
        kept.forget()
    }

    private warnOf(key: object, did: 'was asked with' | 'answered with') {
        if (this.warnedOf.has(key)) return
        this.warnedOf.add(key)
        logger.warn(`A shared read ${did} what is no plain data, such as a class instance, so it is not shared.`)
    }
}

/**
 * An answer as it is kept. Each who asked is given a copy, also the one whose read it was, so no one changes what the
 * next is given. One that is no plain data cannot be copied, and is given as it is.
 */
class SharedAnswer<Answer> {
    public readonly isPlainData: boolean

    public constructor(private readonly answer: Answer) {
        this.isPlainData = isPlainData(answer)
    }

    public given(): Answer {
        return this.isPlainData ? structuredClone(this.answer) : this.answer
    }
}

/** Whether `structuredClone` copies the value as it is, which it does not a class instance, nor at all a function. */
function isPlainData(value: unknown): boolean {
    if (typeof value === 'function' || typeof value === 'symbol') return false
    if (typeof value !== 'object' || value === null || types.isDate(value)) return true
    if (Array.isArray(value)) return value.every(isPlainData)
    const prototype = Reflect.getPrototypeOf(value)
    const isPlainObject = prototype !== null && Reflect.getPrototypeOf(prototype) === null
    return isPlainObject && Object.values(value).every(isPlainData)
}

import '@ow-server-only'
import { WritesTold } from '@/lib/localCache'
import logger from '@/lib/logger'
import { addSeenByAnAnswer, onTablesWritten, TablesSeen, watchTablesRead } from '@/prisma/tableWatch/watch'
import { AsyncLocalStorage } from 'async_hooks'
import { createHash } from 'crypto'
import { types } from 'util'
import { deserialize, serialize } from 'v8'
import type { Tables } from '@/prisma/tableWatch/tablesOfQuery'

/**
 * How many answers a {@link MapSharedCache} keeps before it drops the least recently used. An answer of the
 * reads shared today weighs 0.1 to 1.2 kB as JSON on the seeded database, so a full cache holds a few megabytes.
 */
export const SHARED_CACHE_SIZE = 1000

/**
 * How long an answer is given at most, from when its read began. It bounds what the cache is not told of: a read whose
 * answer changes with the clock, a write made outside the app, and a write by another process where each has a cache of
 * its own or Redis is away.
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
 * An answer is given until a table its read read is written, by whatever the cache is told of, and for
 * {@link SHARED_CACHE_TIME_LIMIT_MS} at most.
 *
 * A kind of cache says only how it is asked, and where it keeps its answers and its count of writes.
 */
export abstract class SharedCache {
    private readonly underWay = new Map<string, AnswerUnderWay>()
    private readonly warnedOf = new Set<string>()

    /**
     * A new cache of this kind is the one of the process from now on, and the one before is let go. `next dev` begins
     * one when it starts and not when this module is edited, so an edit here takes a restart to be in force.
     */
    public static beginForProcess<Args extends unknown[], Cache extends SharedCache>(
        this: new (...args: Args) => Cache,
        ...args: Args
    ): Cache {
        const cache = new this(...args)
        SharedCache.stopForProcess()
        state.stopListening = onTablesWritten(tables => cache.tell(tables))
        state.cache = cache
        return cache
    }

    public static stopForProcess(): void {
        state.stopListening?.()
        state.cache?.stop()
        state.stopListening = undefined
        state.cache = undefined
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
     * What is kept for the key and what was asked of it, compared by value, or `read` run and its answer kept, where it
     * may be. One that read no table, tables that cannot be told or another system is not kept, nor one that is no plain
     * data. Those who ask in the process while it runs share it, but not its failure, and each is given a copy of its
     * own. The read that asked has the tables of the answer too.
     */
    public async remember<Answer>(
        key: SharedCacheKey<Answer>,
        read: () => Promise<NoInfer<Answer>>,
        asked: unknown,
    ): Promise<Answer> {
        if (!isPlainData(asked)) {
            this.warnOf(key.name, 'was asked with')
            return await read()
        }
        // Before the read runs, which is handed what was asked and may change it.
        const name = `${key.name}:${createHash('sha256').update(serialize(asked)).digest('base64url')}`
        const found = await this.ask(name)
        if (!found) return await read()

        const kept = found.kept && key.answerIn(found.kept.bytes)
        if (found.kept && kept) {
            addSeenByAnAnswer(seenOf(found.kept.tables))
            return kept.answer
        }

        const underWay = this.underWay.get(name)
        const isOfThisCount = underWay?.readAfter === found.count && underWay.connection === found.connection
        if (isOfThisCount && isInTime(underWay.readAt)) {
            const bytes = await underWay.bytes.catch(() => undefined)
            const joined = bytes && key.answerIn(bytes)
            if (joined) {
                addSeenByAnAnswer(underWay.seen)
                return joined.answer
            }
        }
        return await this.readAndKeep(key.name, name, read, found)
    }

    /**
     * Tells of a write to the tables, after which no answer that read one of them is given. The write is done for its
     * caller once what this returns has settled, and it never rejects.
     */
    public abstract tell(tables: Tables): void | Promise<void>

    /** What is kept by the name, and nothing where the cache cannot be asked: the read is then run and not kept. */
    protected abstract ask(name: string): Found | undefined | Promise<Found | undefined>

    /** Throws where the cache is kept outside the process and is not in use there now. */
    public assertAnswers(): void | Promise<void> {}

    /** Lets go of what the cache holds outside the process. */
    public stop(): void {}

    private async readAndKeep<Answer>(
        keyName: string,
        name: string,
        read: () => Promise<Answer>,
        { count: readAfter, connection, keep }: Found,
    ) {
        const readAt = Date.now()
        const { result, seen } = watchTablesRead(read)
        const underWay = {
            bytes: result.then(answer => (isPlainData(answer) ? serialize(answer) : undefined)),
            readAfter,
            connection,
            readAt,
            seen,
        }
        this.underWay.set(name, underWay)
        try {
            const bytes = await underWay.bytes
            if (!bytes) this.warnOf(keyName, 'answered with')
            if (bytes && seen.tables !== 'unknown' && !seen.readOutsideTheDatabase) {
                await keep({ bytes, readAfter, readAt, tables: Array.from(seen.tables) })
            }
            return await result
        } finally {
            if (this.underWay.get(name) === underWay) this.underWay.delete(name)
            addSeenByAnAnswer(seen)
        }
    }

    private warnOf(keyName: string, did: 'was asked with' | 'answered with') {
        if (this.warnedOf.has(keyName)) return
        this.warnedOf.add(keyName)
        logger.warn(
            `The shared read ${keyName} ${did} what is no plain data, such as a class instance, so it is not shared.`
        )
    }
}

const namesOfKeys = new Set<string>()

/**
 * What a shared cache is asked for, which is an operation. Its name stands for it in every process, so no other key has
 * it: two of one name would be given each other's answers.
 */
export class SharedCacheKey<Answer> {
    public constructor(public readonly name: string) {
        if (namesOfKeys.has(name)) sayNameIsTaken(name)
        namesOfKeys.add(name)
    }

    /** The answer in the bytes kept for this key, or nothing when they do not deserialize. */
    public answerIn(bytes: Buffer): { answer: Answer } | undefined {
        try {
            // Only this key's answers are kept by its name, which no type follows through the bytes.
            return { answer: deserialize(bytes) as Answer }
        } catch {
            return undefined
        }
    }
}

/**
 * Refused in a test run, which defines every operation once. In development a module that is reloaded defines its
 * operations again, and in production a build may hold a module twice, which must not stop the site.
 */
function sayNameIsTaken(name: string) {
    const message = `Two shared reads are named ${name}, so each would be given the other's answers.`
    if (process.env.NODE_ENV === 'test') throw new Error(message)
    if (process.env.NODE_ENV === 'production') logger.error(message)
}

/** What a cache has when it is asked, and how it keeps the answer of a read begun now. */
export type Found = {
    /** How many writes it has been told of. */
    count: number,
    /** Which connection the count was read on, where there is one. On another, the same number may count other writes. */
    connection?: number,
    kept?: Pick<KeptAnswer, 'bytes' | 'tables'>,
    keep: (answer: KeptAnswer) => void | Promise<void>,
}

/** An answer as it is kept, serialized, so whoever is given it has a copy, with a date as a date. */
export type KeptAnswer = {
    bytes: Buffer,
    tables: string[],
    /** How many writes had been told of when the read began. */
    readAfter: number,
    readAt: number,
}

type AnswerUnderWay = {
    /** None for an answer that is no plain data. */
    bytes: Promise<Buffer | undefined>,
    readAfter: number,
    connection?: number,
    readAt: number,
    seen: TablesSeen,
}

/** Keeps its answers in the memory of the process, {@link SHARED_CACHE_SIZE} of them at most. */
export class MapSharedCache extends SharedCache {
    private readonly writes = new WritesTold()
    /** The most recently used last. */
    private readonly kept = new Map<string, KeptAnswer>()

    public tell(tables: Tables) {
        this.writes.tell(tables)
    }

    protected ask(name: string): Found {
        const kept = this.kept.get(name)
        this.kept.delete(name)
        const isUsable = kept && isInTime(kept.readAt)
            && this.writes.leaveUsable({ readAfter: kept.readAfter, seen: seenOf(kept.tables), hasEnded: true })
        if (isUsable) this.kept.set(name, kept)
        return {
            count: this.writes.count,
            kept: isUsable ? kept : undefined,
            keep: answer => this.keep(name, answer),
        }
    }

    private keep(name: string, answer: KeptAnswer) {
        this.kept.delete(name)
        this.kept.set(name, answer)
        if (this.kept.size <= SHARED_CACHE_SIZE) return
        const { value: leastRecentlyUsed } = this.kept.keys().next()
        if (leastRecentlyUsed !== undefined) this.kept.delete(leastRecentlyUsed)
    }
}

function isInTime(readAt: number) {
    return Date.now() - readAt < SHARED_CACHE_TIME_LIMIT_MS
}

function seenOf(tables: string[]) {
    const seen = new TablesSeen()
    seen.add(new Set(tables))
    return seen
}

/** Whether `serialize` keeps the value as it is, which it does not a class instance, nor at all a function. */
function isPlainData(value: unknown): boolean {
    if (typeof value === 'function' || typeof value === 'symbol') return false
    if (typeof value !== 'object' || value === null || types.isDate(value)) return true
    if (Array.isArray(value)) return value.every(isPlainData)
    const prototype = Reflect.getPrototypeOf(value)
    const isPlainObject = prototype !== null && Reflect.getPrototypeOf(prototype) === null
    return isPlainObject && Object.values(value).every(isPlainData)
}

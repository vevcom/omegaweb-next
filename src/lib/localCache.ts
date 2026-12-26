import '@ow-server-only'
import { addSeenByAnAnswer, onTablesWritten, watchTablesRead } from '@/prisma/tableWatch/watch'
import { cache } from 'react'
import { AsyncLocalStorage } from 'async_hooks'
import { isDeepStrictEqual } from 'util'
import type { Tables } from '@/prisma/tableWatch/tablesOfQuery'
import type { TablesSeen } from '@/prisma/tableWatch/watch'

type CacheInForce = { cache: LocalCache, isAsked: boolean }

/**
 * One for the process, hung on `globalThis`, as the watcher of the tables is, so one listener tells the cache in
 * force in either runtime, and `next dev` adds none when it loads this module anew.
 */
const stateKey = Symbol.for('omegaweb.localCache')
const processWide: typeof globalThis & { [stateKey]?: AsyncLocalStorage<CacheInForce> } = globalThis

/** Remembers what was read, for all who ask the same cache the same, until a table it was read from is written. */
export class LocalCache {
    private static readonly ofRender = new LocalCache(cache(() => new WritesTold()))
    private static readonly cacheInForce = processWide[stateKey] ??= LocalCache.toldOfWrites()

    /** Takes the writes told of, which the answers are kept by: they live as long as it, and are shared where it is one. */
    private constructor(private readonly writesTold: () => WritesTold) {}

    /**
     * The cache of the render under way, shared by the layouts, the page and its sections. React's `cache` keeps
     * it for that render, so every render starts with nothing remembered, and outside a render, as in an action
     * or a route handler, nothing is.
     */
    public static forRender(): LocalCache {
        return LocalCache.ofRender
    }

    /** The cache the code under way was called {@link during}, and none where {@link withNoneInForce} says so. */
    public static inForce(): LocalCache | undefined {
        const inForce = LocalCache.cacheInForce.getStore()
        return inForce?.isAsked ? inForce.cache : undefined
    }

    /**
     * Runs the callback with no cache in force. The one around it is still told by the Prisma client of what it
     * writes, or for a write in a transaction the one in force where that was opened.
     */
    public static withNoneInForce<Result>(callback: () => Result): Result {
        const around = LocalCache.cacheInForce.getStore()
        return around ? LocalCache.cacheInForce.run({ cache: around.cache, isAsked: false }, callback) : callback()
    }

    /**
     * Runs what may write, with no cache in force, so it reads what it wrote. When it ends, also by throwing, the
     * cache around it is told that something may have been written which no table shows.
     */
    public static async aroundWrite<Result>(write: () => Promise<Result>): Promise<Result> {
        try {
            return await LocalCache.withNoneInForce(write)
        } finally {
            LocalCache.cacheInForce.getStore()?.cache.writesTold().tell(new Set())
        }
    }

    /** Runs the callback with this cache in force, for it and all it calls. */
    public during<Result>(callback: () => Result): Result {
        return LocalCache.cacheInForce.run({ cache: this, isAsked: true }, callback)
    }

    /**
     * The answer kept for the key and what was asked of it, compared by value, or `read` run and its answer kept.
     * What is kept is the promise, so those who ask at the same time share one read, and a read that fails is kept
     * too. The read that asked has the tables of the answer too, so it is forgotten with it.
     */
    public remember<Answer>(
        key: LocalCacheKey<Answer>,
        read: () => Promise<NoInfer<Answer>>,
        asked?: unknown,
    ): Promise<Answer> {
        const writes = this.writesTold()
        const answers = key.answers.get(writes) ?? []
        key.answers.set(writes, answers)

        let kept = answers.find(answer => (
            (key.outlivesWrites || writes.leaveUsable(answer)) && isDeepStrictEqual(answer.asked, asked)
        ))
        if (!kept) {
            kept = keptAnswerOf(read, asked, writes.count)
            answers.push(kept)
        }

        const { answer, seen } = kept
        // Before the one who asked goes on, who is handed the answer after this.
        const addToTheReadThatAsked = () => addSeenByAnAnswer(seen)
        void answer.then(addToTheReadThatAsked, addToTheReadThatAsked)
        return answer
    }

    private static toldOfWrites() {
        const cacheInForce = new AsyncLocalStorage<CacheInForce>()
        onTablesWritten(tables => cacheInForce.getStore()?.cache.writesTold().tell(tables))
        return cacheInForce
    }
}

/**
 * What a local cache is asked for, such as the session, or an operation, of which much may be asked. It holds the
 * answers of each cache, and so knows their type.
 */
export class LocalCacheKey<Answer> {
    public readonly answers = new WeakMap<WritesTold, KeptAnswer<Answer>[]>()
    public readonly outlivesWrites: boolean

    public constructor({ outlivesWrites = false } = {}) {
        this.outlivesWrites = outlivesWrites
    }
}

type KeptAnswer<Answer> = {
    asked: unknown,
    answer: Promise<Answer>,
    /** How many writes had been told of when the read began. */
    readAfter: number,
    /** The tables the read has read, which is all of them once it has ended. */
    seen: TablesSeen,
    hasEnded: boolean,
}

function keptAnswerOf<Answer>(read: () => Promise<Answer>, asked: unknown, readAfter: number): KeptAnswer<Answer> {
    const { result: answer, seen } = watchTablesRead(read)
    const kept = { asked, answer, readAfter, seen, hasEnded: false }
    const end = () => {
        kept.hasEnded = true
    }
    void answer.then(end, end)
    return kept
}

/**
 * The writes a cache has been told of. They are counted, and a table keeps the count at the last write to it. An
 * answer keeps the count from when its read began, and is given while none of its tables has been written since. So
 * nothing is emptied at a write, and one that ends while a read is under way makes its answer unusable though the
 * read began first.
 */
export class WritesTold {
    private told = 0
    private readonly lastToTable = new Map<string, number>()
    private lastToUnknownTables = 0

    public get count() {
        return this.told
    }

    public tell(tables: Tables) {
        this.told++
        if (tables === 'unknown') {
            this.lastToUnknownTables = this.told
            return
        }
        tables.forEach(table => this.lastToTable.set(table, this.told))
    }

    /** One that read no table, or tables that cannot be told, is given until anything is told of. */
    public leaveUsable({ readAfter, seen, hasEnded }: Omit<KeptAnswer<unknown>, 'asked' | 'answer'>) {
        if (this.told === readAfter) return true
        const { tables } = seen
        if (!hasEnded || tables === 'unknown' || seen.readOutsideTheDatabase) return false
        if (this.lastToUnknownTables > readAfter) return false
        return Array.from(tables).every(table => (this.lastToTable.get(table) ?? 0) <= readAfter)
    }
}

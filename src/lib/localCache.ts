import '@ow-server-only'
import { cache } from 'react'
import { AsyncLocalStorage } from 'async_hooks'
import { isDeepStrictEqual } from 'util'

/** Remembers what was read, for all who ask the same cache the same, until something is written. */
export class LocalCache {
    private static readonly ofRender = new LocalCache(cache(() => ({ always: {}, untilWrite: {} })))
    private static readonly cacheInForce = new AsyncLocalStorage<LocalCache | undefined>()

    /** Takes what the answers are kept for: they live as long as the object, and are shared where it is one. */
    private constructor(private readonly keptFor: () => { always: object, untilWrite: object }) {}

    /**
     * The cache of the render under way, shared by the layouts, the page and its sections. React's `cache` keeps
     * it for that render, so every render starts with nothing remembered, and outside a render, as in an action
     * or a route handler, nothing is.
     */
    public static forRender(): LocalCache {
        return LocalCache.ofRender
    }

    /** The cache the code under way was called {@link during}, and none in what writes, see {@link aroundWrite}. */
    public static inForce(): LocalCache | undefined {
        return LocalCache.cacheInForce.getStore()
    }

    /**
     * Runs what may write. No cache is in force for it, so it reads what it wrote, and when it ends, also by
     * throwing, the cache in force around it forgets what it remembered, but for a key that `outlivesWrites`.
     */
    public static async aroundWrite<Result>(write: () => Promise<Result>): Promise<Result> {
        const around = LocalCache.inForce()
        try {
            return await LocalCache.cacheInForce.run(undefined, write)
        } finally {
            if (around) around.keptFor().untilWrite = {}
        }
    }

    /** Runs the callback with this cache in force, for it and all it calls. */
    public during<Result>(callback: () => Result): Result {
        return LocalCache.cacheInForce.run(this, callback)
    }

    /**
     * The answer kept for the key and what was asked of it, compared by value, or `read` run and its answer kept.
     * What is kept is the promise, so those who ask at the same time share one read, and a read that fails is kept
     * too.
     */
    public remember<Answer>(
        key: LocalCacheKey<Answer>,
        read: () => Promise<NoInfer<Answer>>,
        asked?: unknown,
    ): Promise<Answer> {
        const { always, untilWrite } = this.keptFor()
        const keptFor = key.outlivesWrites ? always : untilWrite
        const answers = key.answers.get(keptFor) ?? []
        key.answers.set(keptFor, answers)

        const kept = answers.find(answer => isDeepStrictEqual(answer.asked, asked))
        if (kept) return kept.answer
        const answer = read()
        answers.push({ asked, answer })
        return answer
    }
}

/**
 * What a local cache is asked for, such as the session, or an operation, of which much may be asked. It holds the
 * answers of each cache, and so knows their type.
 */
export class LocalCacheKey<Answer> {
    public readonly answers = new WeakMap<object, { asked: unknown, answer: Promise<Answer> }[]>()
    public readonly outlivesWrites: boolean

    public constructor({ outlivesWrites = false } = {}) {
        this.outlivesWrites = outlivesWrites
    }
}

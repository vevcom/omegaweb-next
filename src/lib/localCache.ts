import '@ow-server-only'
import { cache } from 'react'

/** Remembers what was read, for all who ask the same cache with the same key. */
export class LocalCache {
    private static readonly ofRender = new LocalCache(cache(() => ({})))

    /** Takes what the answers are kept for: they live as long as the object it gives, and are shared where it is one. */
    private constructor(private readonly keptFor: () => object) {}

    /**
     * The cache of the render under way, shared by the layouts, the page and its sections. React's `cache` keeps
     * it for that render, so every render starts with nothing remembered, and outside a render, as in an action
     * or a route handler, nothing is.
     */
    public static forRender(): LocalCache {
        return LocalCache.ofRender
    }

    /**
     * The answer kept for the key, or `read` run and its answer kept. What is kept is the promise, so those who
     * ask at the same time share one read, and a read that fails is kept too.
     */
    public remember<Answer>(key: LocalCacheKey<Answer>, read: () => Promise<NoInfer<Answer>>): Promise<Answer> {
        const keptFor = this.keptFor()
        const answer = key.answers.get(keptFor) ?? read()
        key.answers.set(keptFor, answer)
        return answer
    }
}

/** What a local cache is asked for, such as the session. It holds the answers of each cache, and so knows their type. */
export class LocalCacheKey<Answer> {
    public readonly answers = new WeakMap<object, Promise<Answer>>()
}

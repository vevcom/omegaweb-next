import { redisUrl } from '@/lib/redisSharedCache'
import { createClient } from '@redis/client'
import { randomUUID } from 'crypto'

type Client = ReturnType<typeof client>

export type Act = (byHand: Client) => Promise<unknown>

/** Does to Redis what no cache does, as someone at a `redis-cli` would. */
export async function byHand<Result>(action: (byHand: Client) => Promise<Result>) {
    const connected = client()
    await connected.connect()
    try {
        return await action(connected)
    } finally {
        connected.destroy()
    }
}

const namespaces: string[] = []

/** A namespace of a test's own for a cache in Redis. A file that makes any ends with {@link deleteWritesOfNamespaces}. */
export function newNamespace(): string {
    const namespace = randomUUID()
    namespaces.push(namespace)
    return namespace
}

/** The key of the count of writes, which has no expiry. */
export function writesOf(namespace: string) {
    return `{${namespace}}:writes`
}

export async function deleteWritesOfNamespaces() {
    const keys = namespaces.splice(0).map(writesOf)
    if (redisUrl && keys.length > 0) await byHand(redis => redis.del(keys))
}

function client() {
    return createClient({ url: redisUrl })
}

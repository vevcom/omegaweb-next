import '@ow-server-only'
import logger from '@/lib/logger'
import { SHARED_CACHE_TIME_LIMIT_MS, SharedCache } from '@/lib/sharedCache'
import { createClient, ErrorReply, RESP_TYPES } from '@redis/client'
import { createHash } from 'crypto'
import type { Found, KeptAnswer } from '@/lib/sharedCache'
import type { Tables } from '@/prisma/tableWatch/tablesOfQuery'

/**
 * How long a request waits for each call of Redis at most, before it goes on without it. A miss makes
 * two, to ask and to keep, and a write one.
 */
export const SHARED_CACHE_REDIS_TIMEOUT_MS = 250

/** How long after a command fails the cache asks Redis again, when the connection itself holds. */
const RETRY_MS = 1000

/** How long a connection may owe an answer before the cache lets it go and connects anew. */
export const SILENT_CONNECTION_MS = 5000

/** The Redis the shared cache is kept in. Unset or empty, each process of the app has one in memory and the worker none. */
export const redisUrl = process.env.REDIS_URL || undefined

type Script = { lua: string, sha: string }

/**
 * Whether an answer is usable, as `WritesTold` counts it: no write since its read began, or none since
 * to tables that cannot be told nor to one of its tables. One whose count is past the count now was
 * counted on what Redis has lost since, and is refused until the new count has passed its own. It is
 * then judged by the new counts, so it can be given for what is left of its minute. It takes the
 * writes' key lost while answers stay or while a read is under way, which `volatile-lru` never does by
 * itself.
 */
const usable = `
local function usable(writes, count, readAfter, tables)
    if readAfter > count then return false end
    if count == readAfter then return true end
    if tonumber(redis.call('HGET', writes, 'unknown') or 0) > readAfter then return false end
    for name in string.gmatch(tables, '[^,]+') do
        if tonumber(redis.call('HGET', writes, 'table:' .. name) or 0) > readAfter then return false end
    end
    return true
end
local count = tonumber(redis.call('HGET', KEYS[1], 'count') or 0)
`

/**
 * The count, and the tables and the answer when one is kept and usable. One that is not is left: it
 * expires by itself, and the next that is kept overwrites it.
 */
const askScript = scriptOf(`${usable}
local kept = redis.call('HMGET', KEYS[2], 'readAfter', 'readAt', 'tables', 'bytes')
if not kept[1] then return { count } end
local isInTime = tonumber(ARGV[1]) - tonumber(kept[2]) < tonumber(ARGV[2])
if isInTime and usable(KEYS[1], count, tonumber(kept[1]), kept[3]) then return { count, kept[3], kept[4] } end
return { count }
`)

/** Keeps an answer, unless it is unusable already. */
const keepScript = scriptOf(`${usable}
if not usable(KEYS[1], count, tonumber(ARGV[1]), ARGV[3]) then return 0 end
redis.call('HSET', KEYS[2], 'readAfter', ARGV[1], 'readAt', ARGV[2], 'tables', ARGV[3], 'bytes', ARGV[4])
redis.call('PEXPIRE', KEYS[2], ARGV[5])
return 1
`)

/** Counts a write, and keeps the count at it for each of its tables, or for tables that cannot be told. */
const tellScript = scriptOf(`
local count = redis.call('HINCRBY', KEYS[1], 'count', 1)
if ARGV[1] == 'unknown' then
    redis.call('HSET', KEYS[1], 'unknown', count)
else
    for i = 2, #ARGV do redis.call('HSET', KEYS[1], 'table:' .. ARGV[i], count) end
end
return count
`)

/**
 * Keeps the answers and the count of writes in Redis, so every process that begins one shares one
 * cache: an answer read in one is given in all, and a write in one is counted for all at once. Every
 * key has `namespace` as its hash tag, so all of them are on one node of a cluster, as the scripts
 * need. An answer is kept under `version` as well, the build that read it, so a process of another
 * build is never given an answer of another shape. The count is kept by every build alike. A process
 * with no version, such as the worker, only tells of its writes, and neither asks nor keeps.
 *
 * The writes are counted in one hash with no expiry: the count, the count at the last write to each
 * table, and at the last write to tables that cannot be told. An answer is a hash of its own, with
 * the count from when its read began, when that was, its tables and the answer, and expires at the
 * time limit. So Redis's `maxmemory` with `volatile-lru` drops answers, the least recently used
 * first, and never the count they are judged by. Were that count lost while answers stay or while a
 * read is under way, an answer counted on it would be refused only until the new count has passed its
 * own. A write is told in one script, and an answer asked for in one, which also gives the count a read
 * begun now keeps. A script runs alone, so a write whose count is taken after an answer's read began
 * makes the answer unusable, whichever process kept it and when.
 *
 * Redis away, or slower than `SHARED_CACHE_REDIS_TIMEOUT_MS`, is logged once, and the cache is then
 * neither asked nor told until it does again what a request asks of it, so what is read goes to the
 * database and no request waits for it. A write it was not told of, by this process or by any while
 * Redis lost what it held, is not seen by anyone. So before it is asked again after a write it missed,
 * and on every new connection, it is told of a write to tables that cannot be told, which makes every
 * answer kept so far unusable, and a read begun on an earlier connection is neither kept nor joined. A
 * connection that owes an answer for `SILENT_CONNECTION_MS` is replaced, and one that is merely idle
 * never is, since each new connection makes every answer unusable for every process.
 *
 * With a url that cannot be read, or that has a `#` or a `?` in it, the cache is as with Redis away for
 * good.
 */
export class RedisSharedCache extends SharedCache {
    /** None once the cache is stopped, or when the url cannot be read. */
    private client: Client | undefined
    private readonly keys
    /** Asked and told: connected, and told of every write made here, or of one that covers them. */
    private isReady = false
    private wasAway = false
    private hasMissedWrites = false
    private recovery: Promise<void> | undefined
    private connections = 0
    /** The connection a write to tables that cannot be told was last told on. */
    private toldOn = 0
    private stopAwaitingAnswer: (() => void) | undefined
    private readonly ready: Promise<void>
    private becameReady = () => {}

    public constructor(private readonly url: string, private readonly version: string | null, namespace = 'omegaweb') {
        super()
        this.keys = {
            writes: `{${namespace}}:writes`,
            answer: (name: string) => `{${namespace}}:answer:${version}:${name}`,
        }
        this.ready = new Promise(resolve => {
            this.becameReady = resolve
        })
        try {
            this.connect()
        } catch {
            // The error holds the url, and so its password.
            logger.error('REDIS_URL could not be read as the url of a Redis, so no answer is shared through Redis.')
        }
    }

    public async tell(tables: Tables) {
        if (!this.isReady) {
            this.hasMissedWrites = true
            return
        }
        await this.count(tables).catch((error: unknown) => {
            this.hasMissedWrites = true
            this.away(error)
        })
    }

    /** Resolves once the cache is first asked and told. */
    public whenReady(): Promise<void> {
        return this.ready
    }

    public async assertAnswers() {
        await this.find(this.keys.answer('')).catch((error: unknown) => {
            throw new Error(said(error))
        })
        // One out of memory answers what only reads.
        if (!this.isReady) throw new Error('Redis answers, but the cache is neither asked nor told')
    }

    protected async ask(name: string): Promise<Found | undefined> {
        if (!this.isReady || this.version === null) return undefined
        const answerKey = this.keys.answer(name)
        const connection = this.connections
        const found = await this.find(answerKey).catch((error: unknown) => {
            this.away(error)
            return undefined
        })
        return found && { ...found, connection, keep: answer => this.keep(answerKey, answer, connection) }
    }

    public stop() {
        const { client } = this
        this.client = undefined
        this.isReady = false
        this.stopAwaitingAnswer?.()
        client?.destroy()
    }

    /** With a new client each time, since one that is destroyed while it connects goes on and connects. */
    private connect() {
        const client = clientOf(this.url)
        this.client = client
        const lost = (error: unknown) => {
            if (client !== this.client) return
            this.stopAwaitingAnswer?.()
            this.away(error)
        }
        client.on('error', lost)
        client.on('connect', () => {
            if (client === this.client) this.awaitAnswer()
            else client.destroy()
        })
        client.on('ready', () => {
            if (client !== this.client) return
            this.connections++
            void this.recover()
        })
        client.connect().catch(lost)
    }

    /** Replaces the connection unless it answers in time, counted from when an answer is first late. */
    private awaitAnswer() {
        if (this.stopAwaitingAnswer) return
        const stop = afterReading(SILENT_CONNECTION_MS, () => {
            this.stopAwaitingAnswer = undefined
            const { client } = this
            this.connect()
            this.away(new Error(`Redis gave no answer for ${SILENT_CONNECTION_MS} ms`))
            client?.destroy()
        })
        this.stopAwaitingAnswer = () => {
            this.stopAwaitingAnswer = undefined
            stop()
        }
    }

    private async find(answerKey: string) {
        const reply = await this.run(this.send(askScript, [this.keys.writes, answerKey], [
            String(Date.now()), String(SHARED_CACHE_TIME_LIMIT_MS),
        ]))
        if (!Array.isArray(reply) || typeof reply[0] !== 'number') throw new Error('Redis gave no count of writes')
        const [count, tables, bytes] = reply
        return {
            count,
            kept: Buffer.isBuffer(tables) && Buffer.isBuffer(bytes)
                ? { bytes, tables: tables.toString().split(',') }
                : undefined,
        }
    }

    // A read begun on an earlier connection may have been counted on what Redis has since lost.
    private async keep(answerKey: string, answer: KeptAnswer, connection: number) {
        if (!this.isReady || connection !== this.connections) return
        const expiresIn = SHARED_CACHE_TIME_LIMIT_MS - (Date.now() - answer.readAt)
        if (expiresIn <= 0) return
        await this.write(answerKey, answer, expiresIn).catch((error: unknown) => this.away(error))
    }

    private write(answerKey: string, answer: KeptAnswer, expiresIn: number) {
        return this.run(this.send(keepScript, [this.keys.writes, answerKey], [
            String(answer.readAfter), String(answer.readAt), answer.tables.join(','), answer.bytes, String(expiresIn),
        ]))
    }

    /** What a request does, since a Redis that answers may still refuse it, as one out of memory does. */
    private async tryOut() {
        const noAnswersKey = this.keys.answer('')
        const { count } = await this.find(noAnswersKey)
        await this.write(noAnswersKey, { bytes: Buffer.of(), readAfter: count, readAt: Date.now(), tables: [] }, 1)
    }

    private count(tables: Tables) {
        const told = tables === 'unknown' ? ['unknown'] : ['tables', ...Array.from(tables)]
        return this.run(this.send(tellScript, [this.keys.writes], told))
    }

    private away(error: unknown) {
        if (!this.client) return
        this.isReady = false
        if (!this.wasAway) {
            this.wasAway = true
            const meanwhile = 'it is neither asked nor told until it is back, and what is read comes from the database'
            logger.warn(`The shared cache in Redis is away, so ${meanwhile}: ${said(error)}`)
        }
        // The client tries again by itself when the connection is lost, and only then.
        if (this.client.isReady) setTimeout(() => void this.recover(), RETRY_MS).unref()
    }

    private recover() {
        if (!this.client) return undefined
        this.recovery ??= (async () => {
            try {
                if (this.version !== null) await this.tryOut()
                while (this.toldOn !== this.connections || this.hasMissedWrites) {
                    const connection = this.connections
                    this.hasMissedWrites = false
                    await this.count('unknown').catch((error: unknown) => {
                        this.hasMissedWrites = true
                        throw error
                    })
                    this.toldOn = connection
                }
                this.isReady = true
                this.becameReady()
                if (this.wasAway) logger.info('The shared cache in Redis is back.')
                this.wasAway = false
            } catch (error) {
                this.away(error)
            } finally {
                this.recovery = undefined
            }
        })()
        return this.recovery
    }

    // The client's own timeout ends only the wait to send a command, so one that is sent waits here.
    private run<Reply>(command: Promise<Reply>) {
        command.then(() => this.stopAwaitingAnswer?.(), (error: unknown) => {
            if (error instanceof ErrorReply) this.stopAwaitingAnswer?.()
        })
        let stopWaiting = () => {}
        const timeout = new Promise<never>((_, reject) => {
            stopWaiting = afterReading(SHARED_CACHE_REDIS_TIMEOUT_MS, () => {
                this.awaitAnswer()
                reject(new Error(`Redis gave no answer within ${SHARED_CACHE_REDIS_TIMEOUT_MS} ms`))
            })
        })
        return Promise.race([command, timeout]).finally(stopWaiting)
    }

    private async send(script: Script, keys: string[], args: (string | Buffer)[]) {
        if (!this.client) throw new Error('There is no connection to Redis')
        try {
            return await this.client.evalSha(script.sha, { keys, arguments: args })
        } catch (error) {
            if (!(error instanceof ErrorReply) || !error.message.startsWith('NOSCRIPT')) throw error
            return await this.client.eval(script.lua, { keys, arguments: args })
        }
    }
}

type Client = ReturnType<typeof clientOf>

function clientOf(url: string) {
    // Either ends the host. In a password that is not percent-encoded, the user and the password's beginning would be
    // read as the host and its port, which the client's errors name.
    if (/[#?]/.test(url)) throw new Error('The url of a Redis has no `#` and no `?`')
    return createClient({
        url,
        disableOfflineQueue: true,
        commandOptions: { typeMapping: { [RESP_TYPES.BLOB_STRING]: Buffer } },
    })
}

/** Runs what it is given after the time, but not before what came while the event loop was held is read. */
function afterReading(ms: number, run: () => void) {
    let isStopped = false
    const timer = setTimeout(() => setImmediate(() => {
        if (!isStopped) run()
    }), ms)
    return () => {
        isStopped = true
        clearTimeout(timer)
    }
}

/** A Redis that knows no `HELLO` answers it with what it was sent, the password with it. */
function said(error: unknown) {
    return String(error).split(', with args beginning with')[0]
}

function scriptOf(lua: string): Script {
    return { lua, sha: createHash('sha1').update(lua).digest('hex') }
}

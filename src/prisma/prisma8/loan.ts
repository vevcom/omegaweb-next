import { EventEmitter } from 'events'
import type { Client, QueryConfig, QueryResult } from 'pg'

const boundaries: ReadonlySet<string> = new Set(['BEGIN', 'COMMIT', 'ROLLBACK'])

/** Whatever else begins or ends a transaction, after any comments. What goes back to a savepoint does not. */
const otherBoundary = new RegExp([
    /^(?:\s|--.*\n|\/\*[^]*?\*\/)*/,
    /(?:BEGIN|START\s+TRANSACTION|COMMIT|END|ABORT|PREPARE\s+TRANSACTION|ROLLBACK(?!\s+(?:(?:WORK|TRANSACTION)\s+)?TO\b))\b/,
].map(part => part.source).join(''), 'i')

const nothing: QueryResult = { rows: [], rowCount: 0, command: '', oid: 0, fields: [] }

/**
 * The connection of an open transaction of Prisma 7, as Prisma 8 is lent it. The transaction is not 8's to begin, commit or
 * roll back, nor the connection its to give back to the pool, so what it sends for that goes no further. Once Prisma 7 ends
 * the transaction, also when its time has run out under a callback that goes on, nothing more is sent: the connection is
 * then on its way to another request.
 */
export class Loan extends EventEmitter {
    private hasEnded = false

    public constructor(private readonly connection: Client) {
        super()
    }

    public end() {
        this.hasEnded = true
    }

    public async query(query: string | QueryConfig): Promise<QueryResult> {
        const text = typeof query === 'string' ? query : query.text
        if (boundaries.has(text)) return nothing
        if (otherBoundary.test(text)) throw new Error(`Prisma 8 may not end the transaction of Prisma 7: ${text}`)
        if (this.hasEnded) {
            throw Object.assign(new Error('The transaction has ended.'), { code: 'RUNTIME.TRANSACTION_CLOSED' })
        }
        return await this.connection.query(query)
    }

    public release() {
        // It is Prisma 7 that gives it back.
    }
}

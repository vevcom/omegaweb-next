import '@ow-server-only'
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
 * The connection of an open transaction of Prisma 7, as Prisma 8 is lent it: what would begin or end the transaction is not
 * sent, and nothing is once Prisma 7 has ended it, since the connection is then on its way to another request.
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
        // The client on loans and the root one each count the names of what they prepare from one, on the same connections.
        const named = typeof query !== 'string' && query.name !== undefined
        return await this.connection.query(named ? { ...query, name: `loan_${query.name}` } : query)
    }

    public release() {
        // It is Prisma 7 that gives it back.
    }
}

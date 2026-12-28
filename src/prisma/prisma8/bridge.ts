import { poolForPrisma8, prisma8On } from './client'
import { Loan } from './loan'
import { Prisma } from '@/prisma-generated-pn-client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Client } from 'pg'
import { AsyncLocalStorage } from 'async_hooks'
import type { Prisma8 } from './client'
import type { Pool } from 'pg'

/**
 * Lets Prisma 8 work beside Prisma 7, until 7 is removed: the two share one pool, and in a transaction of 7 there is a
 * client of 8 on the connection of that transaction, so what both write commits or is undone together.
 *
 * Each transaction of 7 has one of 8 around its callback. The statements that would begin and end that one are not sent,
 * see {@link Loan}, so it costs no trip to the database and 7 alone decides how the transaction ends.
 */

const stateKey = Symbol.for('omegaweb.prisma8')
const processWide: typeof globalThis & { [stateKey]?: WeakMap<object, Prisma8> } = globalThis

/** By client of Prisma 7, root or of a transaction. One for the process, since the app has several copies of this module. */
const prisma8ByClient = processWide[stateKey] ??= new WeakMap()

/** Where the adapter leaves the connection of the transaction it begins, for the one who opens the transaction. */
const beginning = new AsyncLocalStorage<{ loan?: Loan }>()

/** The client of Prisma 8 that stands where that of Prisma 7 does: in the same transaction, or in none. */
export function prisma8Of(prisma7: object): Prisma8 {
    const prisma8 = prisma8ByClient.get(prisma7)
    if (!prisma8) throw new Error('This client of Prisma 7 has none of Prisma 8 beside it.')
    return prisma8
}

/** The adapter of a client that {@link besidePrisma8} is given. */
export class PrismaPgWithLoans extends PrismaPg {
    override async connect() {
        const adapter = await super.connect()
        const startTransaction = adapter.startTransaction.bind(adapter)
        adapter.startTransaction = async isolationLevel => {
            const transaction = await startTransaction(isolationLevel)
            const begun = beginning.getStore()
            if (!begun) return transaction

            const connection: unknown = Reflect.get(transaction, 'client')
            if (!(connection instanceof Client)) {
                // Prisma 7 does not know of the transaction yet, so no one else gives its connection back.
                await transaction.executeRaw({ sql: 'ROLLBACK', args: [], argTypes: [] })
                await transaction.rollback()
                throw new Error('The adapter of Prisma 7 no longer leaves the connection of a transaction where it did.')
            }
            const loan = new Loan(connection)
            begun.loan = loan
            const executeRaw = transaction.executeRaw.bind(transaction)
            transaction.executeRaw = query => {
                if (query.sql === 'COMMIT' || query.sql === 'ROLLBACK') loan.end()
                return executeRaw(query)
            }
            return transaction
        }
        return adapter
    }
}

/** The extension that goes on last, for a client of Prisma 7 on the pool, whose adapter is a {@link PrismaPgWithLoans}. */
export const besidePrisma8 = (pool: Pool) => Prisma.defineExtension(client => {
    const lending = new AsyncLocalStorage<Loan>()
    const loans = Object.assign(poolForPrisma8({}), {
        connect: () => {
            const loan = lending.getStore()
            if (!loan) return Promise.reject(new Error('No connection is lent to Prisma 8.'))
            // As a pool tells of a connection it has made, or it is taken for an old one and asked whether it is alive.
            loans.emit('connect', loan)
            return Promise.resolve(loan)
        },
    })
    const prisma8OnLoans = prisma8On(loans)

    const bridged = client.$extends({
        name: 'besidePrisma8',
        client: {
            $transaction(...args: Parameters<typeof client.$transaction>) {
                const [work, ...options] = args
                if (typeof work !== 'function') return client.$transaction(...args)
                const begun: { loan?: Loan } = {}
                return beginning.run(begun, () => client.$transaction(prisma7 => {
                    if (!begun.loan) throw new Error('A transaction of Prisma 7 began with no connection to lend.')
                    return lending.run(begun.loan, () => prisma8OnLoans.transaction(prisma8 => {
                        prisma8ByClient.set(prisma7, prisma8)
                        return work(prisma7)
                    }))
                }, ...options))
            },
        },
    })
    prisma8ByClient.set(bridged, prisma8On(pool))
    return bridged
})

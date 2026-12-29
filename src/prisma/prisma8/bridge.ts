import '@ow-server-only'
import { poolForPrisma8, prisma8On } from './client'
import { Loan } from './loan'
import { Prisma } from '@/prisma-generated-pn-client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Client } from 'pg'
import { AsyncLocalStorage } from 'async_hooks'
import type { Prisma8 } from './client'
import type { Pool } from 'pg'

/** Lets Prisma 8 work beside Prisma 7 until 7 is removed, see docs/developers/database/prisma-8.md. */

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

/** What a prepared query runs on: a transaction itself, but the runtime of the root client, which refuses it otherwise. */
export function preparedOn(prisma7: object) {
    const prisma8 = prisma8Of(prisma7)
    return prisma8.runtime?.() ?? prisma8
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
                    const { loan } = begun
                    let refusal: { reason: unknown } | undefined
                    return lending.run(loan, () => prisma8OnLoans.transaction(async prisma8 => {
                        prisma8ByClient.set(prisma7, prisma8)
                        try {
                            return await work(prisma7)
                        } catch (reason) {
                            refusal = { reason }
                            throw reason
                        }
                    })).catch((error: unknown) => {
                        // Beside a write of several statements still under way, Prisma 8 throws that it cannot roll back.
                        throw refusal ? refusal.reason : error
                    })
                }, ...options))
            },
        },
    })
    prisma8ByClient.set(bridged, prisma8On(pool))
    return bridged
})

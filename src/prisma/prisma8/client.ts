import '@ow-server-only'
import { queryLogOfPrisma8 } from './queryLog'
import { tableWatchOfPrisma8 } from './tableWatch'
import contractJson from '@/prisma8-generated/contract.json'
import postgres from '@prisma/orm-postgres/runtime'
import { contractFromJson } from '@prisma/orm-postgres/static'
import { createPgPool } from '@prisma/orm-target-postgres/driver/runtime'
import postgresTarget from '@prisma/orm-target-postgres/target/runtime'
import type { Contract } from '@/prisma8-generated/contract.d'
import type { Pool, PoolConfig } from 'pg'

const contract = contractFromJson<Contract>(contractJson)

export function prisma8On(pool: Pool) {
    // Prisma 7 takes the schema of the database from this, while Prisma 8 always asks for `public`.
    if (process.env.DB_SCHEMA && process.env.DB_SCHEMA !== 'public') {
        throw new Error('Prisma 8 reads the schema public, so DB_SCHEMA may name no other.')
    }
    return postgres({
        contract,
        pg: pool,
        middleware: [tableWatchOfPrisma8, queryLogOfPrisma8],
        // The database is signed only once Prisma 8 has the migrations.
        verifyContractSignature: false,
    })
}

/** A pool whose sessions start with what Prisma 8 asks of one, which it otherwise sends a statement of its own to set. */
export function poolForPrisma8(config: PoolConfig) {
    return createPgPool(config, postgresTarget.sessionSettings ?? {})
}

/** What a service queries with: the root client of Prisma 8, or that of a transaction. */
export type Prisma8 = Pick<Root, 'orm' | 'sql' | 'raw' | 'query' | 'execute' | 'prepare'> & Partial<Pick<Root, 'runtime'>>

type Root = ReturnType<typeof prisma8On>

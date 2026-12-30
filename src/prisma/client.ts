import logger from '@/lib/logger'
import { describeText } from '@/lib/logger/withoutSecrets'
import { PrismaClient } from '@/prisma-generated-pn-client'
import { tableWatch } from '@/prisma/tableWatch/watch'
import { PrismaPg } from '@prisma/adapter-pg'
import type { Prisma } from '@/prisma-generated-pn-client'

// To prevent hot reloading from creating new instances of PrismaClient it is stored in the global object.
// Read more about it in the section 'Prevent hot reloading from creating new instances of PrismaClient' here:
// https://www.prisma.io/docs/orm/prisma-client/setup-and-configuration/databases-connections

function newPrisma() {
    const prisma = new PrismaClient({
        log: [
            {
                emit: 'event',
                level: 'query',
            },
            {
                emit: 'event',
                level: 'error',
            },
            {
                emit: 'event',
                level: 'info',
            },
            {
                emit: 'event',
                level: 'warn',
            },
        ],
        adapter: new PrismaPg(
            { connectionString: process.env.DB_URI },
            { schema: process.env.DB_SCHEMA },
        ),
        // A test worker may stand still for longer than the two seconds Prisma gives a transaction to start.
        transactionOptions: process.env.NODE_ENV === 'test' ? { maxWait: 20_000 } : undefined,
    })
    prisma.$on('query', (e) => {
        // Sets select query to silly as it generates an unreasonable amount of logs.
        if (e.query.includes('SELECT')) {
            logger.silly('Prisma', {
                query: e.query,
                duration: e.duration,
            })
        } else {
            logger.debug('Prisma', {
                query: e.query,
                duration: e.duration,
            })
        }
    })

    prisma.$on('error', (e) => {
        if (isReadOfNothing(e)) return
        logger.error('Prisma', {
            message: describeText(e.message),
        })
    })

    prisma.$on('info', (e) => {
        logger.info('Prisma', {
            message: e.message,
        })
    })

    prisma.$on('warn', (e) => {
        logger.warn('Prisma', {
            message: e.message,
        })
    })

    // The watcher goes on after the listeners, since an extended client has no `$on`. That is all it lacks, and
    // nothing calls it on the client handed on, but the compiler takes it for another type than the plain client,
    // which the service layer is typed with.
    return prisma.$extends(tableWatch) as unknown as typeof prisma
}

// This is how the Prisma docs recommend doing it
const globalForPrisma = global as unknown as {
    prisma: ReturnType<typeof newPrisma>
}

export const prisma = globalForPrisma.prisma || newPrisma()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

/**
 * Whether the error is of a `findUniqueOrThrow` or a `findFirstOrThrow` that found no row. Whoever asked is told by
 * what it throws, and decides whether that is an error. The event has no code, only the words of Prisma's P2025.
 */
function isReadOfNothing({ target, message }: Prisma.LogEvent) {
    return target.endsWith('OrThrow') && message.includes('records that were required but not found')
}

import '@ow-server-only'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'

/** What Prisma 8 throws, by the code of Prisma 7 that means the same: the states of Postgres, then codes of its own. */
const codeByErrorOfPrisma8: Record<string, string> = {
    22001: 'P2000',
    22003: 'P2020',
    23001: 'P2003',
    23502: 'P2011',
    23503: 'P2003',
    23505: 'P2002',
    40001: 'P2034',
    '40P01': 'P2034',
    'ORM.RELATION_ROW_MISSING': 'P2025',
    'RUNTIME.NO_ROWS': 'P2025',
    'RUNTIME.TRANSACTION_CLOSED': 'P2028',
}

/** What Prisma 8 wraps around the error that kept it from ending a transaction. */
const wrappers: ReadonlySet<unknown> = new Set(['RUNTIME.TRANSACTION_COMMIT_FAILED', 'RUNTIME.TRANSACTION_ROLLBACK_FAILED'])

/** What is kept of an error that also holds the row that was refused. */
const loggableKeys = ['name', 'message', 'stack', 'code', 'sqlState', 'constraint', 'table', 'column']

/** The code of Prisma 7 for an error the database gave, whichever version of Prisma threw it, or none for another error. */
export function prismaErrorCodeOf(error: unknown): string | undefined {
    if (error instanceof PrismaClientKnownRequestError) return error.code
    if (!(error instanceof Error)) return undefined
    if (isWrapper(error)) return prismaErrorCodeOf(error.cause)
    const codeOfPrisma8 = 'sqlState' in error ? error.sqlState : 'code' in error && error.code
    return typeof codeOfPrisma8 === 'string' ? codeByErrorOfPrisma8[codeOfPrisma8] : undefined
}

/** The error as it may be logged: those of Prisma 8 also hold the values of the row that was refused. */
export function loggableError(error: unknown): unknown {
    if (!(error instanceof Error) || error instanceof PrismaClientKnownRequestError) return error
    // The `detail` is of the error of the driver, which is the cause of one of Prisma 8.
    if (!('sqlState' in error || 'detail' in error || isWrapper(error))) return error
    return {
        ...Object.fromEntries(loggableKeys.map(key => [key, Reflect.get(error, key)])),
        ...(error.cause !== undefined && { cause: loggableError(error.cause) }),
    }
}

function isWrapper(error: Error) {
    return 'code' in error && wrappers.has(error.code)
}

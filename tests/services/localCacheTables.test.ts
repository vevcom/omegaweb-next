import { inRender } from 'tests/app/serverRender'
import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { LocalCache } from '@/lib/localCache'
import { prisma } from '@/prisma-pn-client-instance'
import { defineContract } from '@/services/serviceContract'
import { defineForward, defineOperation } from '@/services/serviceOperation'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { Prisma } from '@/prisma-generated-pn-client'
import type { TransactionFlag } from '@/services/serviceOperation'

type Client = Prisma.TransactionClient

const contract = defineContract('localCacheTablesTest', {
    ask: { authorizer: Require.nothing() },
    askAsUser: { authorizer: Require.permission('OMEGAQUOTES_USE').custom<{ quotes: number }>(({ quotes }) => quotes >= 0) },
})
const session = Session.empty()

const reads = {
    quotes: countedRead(client => client.omegaQuote.count()),
    licenses: countedRead(client => client.license.count()),
    images: countedRead(client => client.image.count()),
    paragraphs: countedRead(client => client.cmsParagraph.count()),
    credentials: countedRead(client => client.credentials.count()),
    usersWithFlairs: countedRead(client => client.user.count({ where: { flairs: { some: {} } } })),
    rawSql: countedRead(client => client.$queryRaw`SELECT count(*)::int FROM "OmegaQuote"`),
    noTable: countedRead(() => Promise.resolve('read from another system')),
}
type ReadName = keyof typeof reads

const writeQuotes = (client: Client) => client.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })
const writeLicenses = (client: Client) => client.license.updateMany({ where: { id: -1 }, data: { link: 'none' } })
const newUser = (username: string): Prisma.UserCreateInput => ({
    username,
    email: `${username}@omega.ntnu.no`,
    bioParagraph: { create: {} },
    ledgerAccount: { create: { type: 'USER' } },
})

/** Runs the callback with the local cache of a render of its own in force. */
const withCache = (callback: () => Promise<unknown>) => inRender(() => LocalCache.forRender().during(callback))

let licenseId: number
let userToDeleteId: number
let userWithFlairsId: number

beforeAll(async () => {
    licenseId = (await prisma.license.create({ data: { name: 'Cache license', link: 'https://license.test' } })).id
    userToDeleteId = (await prisma.user.create({ data: newUser('cache-tables-deleted') })).id
    userWithFlairsId = (await prisma.user.create({ data: newUser('cache-tables-flairs') })).id
})

beforeEach(() => {
    Object.values(reads).forEach(read => read.runs.mockClear())
})

describe('read, write, read', () => {
    const writes: [string, TransactionFlag, (client: Client) => Promise<unknown>, ReadName[]][] = [
        ['a plain update', 'NONE', writeQuotes, ['quotes']],
        ['a nested write', 'NONE', client => client.user.create({ data: newUser('cache-tables-made') }), [
            'paragraphs', 'usersWithFlairs',
        ]],
        ['a delete the database cascades', 'NONE', client => client.user.delete({ where: { id: userToDeleteId } }), [
            'credentials', 'usersWithFlairs',
        ]],
        ['a change of a key other rows refer to', 'NONE', client => client.license.update({
            where: { id: licenseId },
            data: { link: 'https://license.test/moved' },
        }), ['licenses', 'images']],
        ['a write to an implicit many-to-many', 'NONE', client => client.user.update({
            where: { id: userWithFlairsId },
            data: { flairs: { set: [] } },
        }), ['usersWithFlairs']],
        ['an operation that runs in a transaction', 'RUNS_IN', writeQuotes, ['quotes']],
        ['raw SQL', 'NONE', client => client.$executeRaw`SELECT 1`, [
            'quotes', 'licenses', 'images', 'paragraphs', 'credentials', 'usersWithFlairs',
        ]],
    ]

    test.each(writes)('%s makes unusable the answers of the tables it wrote, and no others', async (
        kind, transaction, write, written
    ) => {
        const writeIt = defineOperation(contract.ask, {
            transaction,
            read: false,
            operation: ({ prisma: client }) => write(client),
        })
        const tableReads: ReadName[] = ['quotes', 'licenses', 'images', 'paragraphs', 'credentials', 'usersWithFlairs']

        await withCache(async () => {
            await readAll(tableReads)
            await writeIt({ session })
            await readAll(tableReads)
        })

        expect(tableReads.filter(name => reads[name].runs.mock.calls.length === 2)).toEqual(written)
    })

    test('a transaction makes them unusable when it has committed, and not before', async () => {
        await withCache(async () => {
            await readAll(['quotes', 'licenses'])
            await prisma.$transaction(async tx => {
                await writeQuotes(tx)
                await readAll(['quotes'])
                expect(reads.quotes.runs).toHaveBeenCalledTimes(1)
            })
            await readAll(['quotes', 'licenses'])
        })

        expect(reads.quotes.runs).toHaveBeenCalledTimes(2)
        expect(reads.licenses.runs).toHaveBeenCalledTimes(1)
    })

    test('what is read between a write in a transaction and its commit is not given after the commit', async () => {
        const writeIt = defineOperation(contract.ask, {
            read: false,
            operation: ({ prisma: client }) => writeQuotes(client),
        })

        await withCache(async () => {
            await prisma.$transaction(async tx => {
                await writeIt.internalCall({ prisma: tx })
                await readAll(['quotes', 'licenses'])
            })
            await readAll(['quotes', 'licenses'])
        })

        expect(reads.quotes.runs).toHaveBeenCalledTimes(2)
        expect(reads.licenses.runs).toHaveBeenCalledTimes(1)
    })

    test('a write a transaction set off and left running is told when it is done, after the transaction', async () => {
        await withCache(async () => {
            await readAll(['quotes'])
            const { promise: ended, resolve: end } = Promise.withResolvers<void>()
            let late: Promise<unknown> = Promise.resolve()
            await prisma.$transaction(async tx => {
                await tx.license.count()
                late = ended.then(async () => await writeQuotes(prisma))
            })
            end()
            await late
            await readAll(['quotes'])
        })

        expect(reads.quotes.runs).toHaveBeenCalledTimes(2)
    })

    test('a transaction that is rolled back makes them unusable too', async () => {
        await withCache(async () => {
            await readAll(['quotes', 'licenses'])
            await expect(prisma.$transaction(async tx => {
                await writeQuotes(tx)
                throw new Error('rolled back')
            })).rejects.toThrow('rolled back')
            await readAll(['quotes', 'licenses'])
        })

        expect(reads.quotes.runs).toHaveBeenCalledTimes(2)
        expect(reads.licenses.runs).toHaveBeenCalledTimes(1)
    })

    test('a read whose authorizer refused by what it read is judged again after a write to that table', async () => {
        const authorizerRuns = jest.fn()
        const readAsUser = defineOperation(contract.askAsUser, {
            read: true,
            authorizerData: async ({ prisma: client }) => {
                authorizerRuns()
                return { quotes: await client.omegaQuote.count() }
            },
            operation: () => 'for users',
        })
        const beRefused = () => expect(readAsUser({ session })).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })

        await withCache(async () => {
            await beRefused()
            await writeLicenses(prisma)
            await beRefused()
            expect(authorizerRuns).toHaveBeenCalledTimes(1)
            await writeQuotes(prisma)
            await beRefused()
            expect(authorizerRuns).toHaveBeenCalledTimes(2)
        })
    })
})

describe('an answer that read no table, or tables that cannot be told', () => {
    const writeElsewhere = defineOperation(contract.ask, { read: false, operation: () => 'written to another system' })

    test('is not given again after something that is no read, which leaves those that read a table', async () => {
        await withCache(async () => {
            await readAll(['noTable', 'rawSql', 'licenses'])
            await readAll(['noTable', 'rawSql', 'licenses'])
            await writeElsewhere({ session })
            await readAll(['noTable', 'rawSql', 'licenses'])
        })

        expect(reads.noTable.runs).toHaveBeenCalledTimes(2)
        expect(reads.rawSql.runs).toHaveBeenCalledTimes(2)
        expect(reads.licenses.runs).toHaveBeenCalledTimes(1)
    })

    test('is asked for by a read of a table, whose answer is then not given again either', async () => {
        const runs = jest.fn()
        const readBoth = defineOperation(contract.ask, {
            read: true,
            operation: async ({ prisma: client }) => {
                runs()
                return [await client.license.count(), await reads.noTable.read()]
            },
        })

        await withCache(async () => {
            await readBoth({ session })
            await readBoth({ session })
            await writeElsewhere({ session })
            await readBoth({ session })
        })

        expect(runs).toHaveBeenCalledTimes(2)
    })

    test('is not given again after a write to any table, also one made outside every operation', async () => {
        await withCache(async () => {
            await readAll(['rawSql', 'licenses'])
            await writeQuotes(prisma)
            await readAll(['rawSql', 'licenses'])
        })

        expect(reads.rawSql.runs).toHaveBeenCalledTimes(2)
        expect(reads.licenses.runs).toHaveBeenCalledTimes(1)
    })
})

describe('a read that calls a read', () => {
    const outerRuns = jest.fn()
    const readThroughAnother = defineOperation(contract.ask, {
        read: true,
        operation: async () => {
            outerRuns()
            return { quotes: await reads.quotes.read() }
        },
    })
    const forward = defineForward(contract.ask, {
        forward: ({ enter }) => {
            outerRuns()
            return enter(reads.quotes.operation, {})
        },
    })
    beforeEach(() => {
        outerRuns.mockClear()
    })

    test.each([
        ['an operation', () => readThroughAnother({ session })],
        ['a forward', () => forward({ session })],
    ])('is not given again after a write to a table of a read it called, which the cache answered: %s', async (_, read) => {
        await withCache(async () => {
            await reads.quotes.read()
            await read()
            expect(reads.quotes.runs).toHaveBeenCalledTimes(1)

            await writeLicenses(prisma)
            await read()
            expect(outerRuns).toHaveBeenCalledTimes(1)

            await writeQuotes(prisma)
            await read()
            expect(outerRuns).toHaveBeenCalledTimes(2)
        })
    })

    test('is not given again after a write to a table by which a read it called refused', async () => {
        const readAsUser = defineOperation(contract.askAsUser, {
            read: true,
            authorizerData: async ({ prisma: client }) => ({ quotes: await client.omegaQuote.count() }),
            operation: () => 'for users',
        })
        const leaveOutWhatRefuses = defineForward(contract.ask, {
            forward: async ({ enter }) => {
                outerRuns()
                await enter(reads.licenses.operation, {})
                return await enter(readAsUser, {}).catch(() => 'left out')
            },
        })

        await withCache(async () => {
            expect(await leaveOutWhatRefuses({ session })).toBe('left out')
            await prisma.flair.updateMany({ where: { id: -1 }, data: { name: 'none' } })
            await leaveOutWhatRefuses({ session })
            expect(outerRuns).toHaveBeenCalledTimes(1)

            await writeQuotes(prisma)
            await leaveOutWhatRefuses({ session })
            expect(outerRuns).toHaveBeenCalledTimes(2)
        })
    })
})

test('a read that repairs is not given its own answer from before the repair, and is once nothing is missing', async () => {
    const runs = jest.fn()
    const make = defineOperation(contract.ask, {
        read: false,
        operation: ({ prisma: client }) => client.license.create({
            data: { name: 'Repaired', link: 'https://repaired.test' },
        }),
    })
    const readAndRepair = defineOperation(contract.ask, {
        read: true,
        operation: async ({ prisma: client }) => {
            runs()
            return await client.license.findUnique({ where: { name: 'Repaired' } }) ?? await make.internalCall({})
        },
    })

    await withCache(async () => {
        await readAll(['licenses', 'quotes'])
        const { id } = await readAndRepair({ session })
        expect(await readAndRepair({ session })).toMatchObject({ id })
        expect(await readAndRepair({ session })).toMatchObject({ id })
        await readAll(['licenses', 'quotes'])
    })

    expect(runs).toHaveBeenCalledTimes(2)
    expect(reads.licenses.runs).toHaveBeenCalledTimes(2)
    expect(reads.quotes.runs).toHaveBeenCalledTimes(1)
})

describe('a read under way when a write ends', () => {
    let reading = Promise.withResolvers<void>()
    let waiting = Promise.withResolvers<void>()
    const slowRuns = jest.fn()
    const readSlowly = defineOperation(contract.ask, {
        read: true,
        operation: async ({ prisma: client }) => {
            slowRuns()
            const quotes = await client.omegaQuote.count()
            waiting.resolve()
            await reading.promise
            return quotes
        },
    })

    beforeEach(() => {
        reading = Promise.withResolvers<void>()
        waiting = Promise.withResolvers<void>()
        slowRuns.mockClear()
    })

    test('is what a later call is answered with when the write was to a table it did not read', async () => {
        await withCache(async () => {
            const underWay = readSlowly({ session })
            await writeLicenses(prisma)
            reading.resolve()
            await underWay
            await readSlowly({ session })
        })

        expect(slowRuns).toHaveBeenCalledTimes(1)
    })

    test('is not what a later call is answered with when the write was to a table it read', async () => {
        await withCache(async () => {
            const underWay = readSlowly({ session })
            await writeQuotes(prisma)
            reading.resolve()
            await underWay
            await readSlowly({ session })
        })

        expect(slowRuns).toHaveBeenCalledTimes(2)
    })

    test('is not what a call is given while it is under way, when it waits for a read of that table', async () => {
        const outerRuns = jest.fn()
        const readLicensesAndSlowly = defineOperation(contract.ask, {
            read: true,
            operation: async ({ prisma: client }) => {
                outerRuns()
                await client.license.count()
                return await readSlowly.internalCall({})
            },
        })

        await withCache(async () => {
            const underWay = readLicensesAndSlowly({ session })
            await waiting.promise
            await writeQuotes(prisma)
            const askedAfterTheWrite = readLicensesAndSlowly({ session })
            reading.resolve()
            await Promise.all([underWay, askedAfterTheWrite])
        })

        expect(outerRuns).toHaveBeenCalledTimes(2)
        expect(slowRuns).toHaveBeenCalledTimes(2)
    })
})

function countedRead(read: (client: Client) => Promise<unknown>) {
    const runs = jest.fn()
    const operation = defineOperation(contract.ask, {
        read: true,
        operation: async ({ prisma: client }) => {
            runs()
            return await read(client)
        },
    })
    return { operation, read: () => operation({ session }), runs }
}

async function readAll(names: ReadName[]) {
    for (const name of names) await reads[name].read()
}

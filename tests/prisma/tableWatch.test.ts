import { tablesOfSql } from 'tests/tableWatchCheck'
import { tableMap } from '@/prisma-generated-table-map'
import { prisma } from '@/prisma-pn-client-instance'
import { tablesOfQuery } from '@/prisma/tableWatch/tablesOfQuery'
import { onTablesWritten, watchTablesRead } from '@/prisma/tableWatch/watch'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { flairOperations } from '@/services/flairs/operations'
import * as generatedClient from '@/prisma-generated-pn-client'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { Prisma } from '@/prisma-generated-pn-client'
import type { Tables } from '@/prisma/tableWatch/tablesOfQuery'

const sorted = (tables: Tables) => (tables === 'unknown' ? tables : Array.from(tables).sort())
const tablesOf = (model: string | undefined, operation: string, args: unknown) => {
    const { read, written } = tablesOfQuery(model, operation, args)
    return { read: sorted(read), written: sorted(written) }
}

describe('the tables of a query', () => {
    test('include at any depth, with take, orderBy and _count', () => {
        const include = {
            coverImage: { include: expandedImageIncluder },
            images: { take: 1, orderBy: { createdAt: 'asc' }, include: expandedImageIncluder },
            _count: { select: { images: true } },
        }
        expect(tablesOf('ImageCollection', 'findMany', { include })).toEqual({
            read: ['Image', 'ImageCollection', 'ProcessedImageFiles'], written: [],
        })
    })

    test('select of a relation, and a filter in a counted relation', () => {
        const include = {
            revueSubGroup: { select: { revueGroup: { select: { name: true } } } },
            _count: { select: { memberships: { where: { user: { archived: false } } } } },
        }
        expect(tablesOf('Group', 'findMany', { include }).read).toEqual([
            'Group', 'Membership', 'RevueGroup', 'RevueSubGroup', 'User',
        ])
    })

    test('an implicit many-to-many names its join table, read and written', () => {
        expect(tablesOf('User', 'findUniqueOrThrow', {
            where: { id: 1 },
            select: { flairs: { include: { image: { include: expandedImageIncluder } } } },
        }).read).toEqual(['Flair', 'Image', 'ProcessedImageFiles', 'User', '_userFlairs'])
        expect(tablesOf('User', 'update', { where: { id: 1 }, data: { flairs: { disconnect: { id: 2 } } } }).written)
            .toEqual(['User', '_userFlairs'])
        const newFlair = { name: 'a', rank: 1, imageId: 1 }
        expect(tablesOf('User', 'update', { where: { id: 1 }, data: { flairs: { create: newFlair } } }).written)
            .toEqual(['Flair', 'User', '_userFlairs'])
        expect(tablesOf('User', 'update', { where: { id: 1 }, data: { flairs: { upsert: {
            where: { id: 2 }, create: newFlair, update: { name: 'a' },
        } } } }).written).toEqual(['Flair', 'User', '_userFlairs'])
    })

    test('a relation filter in where and an orderBy on a relation', () => {
        expect(tablesOf('ChatUser', 'findUnique', {
            where: { userId: 1 },
            select: {
                spaceMemberships: {
                    where: { space: { destroyedAt: null } },
                    select: { space: { select: { committee: { select: { shortName: true } } } } },
                    orderBy: { space: { name: 'asc' } },
                },
            },
        }).read).toEqual(['ChatSpace', 'ChatSpaceMember', 'ChatUser', 'Committee'])
        expect(tablesOf('Event', 'findMany', {
            where: { OR: [{ eventTagEvents: { some: { tag: { name: 'x' } } } }, { NOT: { variants: { none: {} } } }] },
            orderBy: [{ hostedByCommittee: { name: 'asc' } }, { variants: { _count: 'desc' } }],
        }).read).toEqual(['Committee', 'Event', 'EventTag', 'EventTagEvent', 'EventVariant'])
    })

    test('nested writes, and a link that writes the table holding the key', () => {
        expect(tablesOf('User', 'create', {
            data: { username: 'a', email: 'b', bioParagraph: { create: {} }, ledgerAccount: { create: { type: 'USER' } } },
        }).written).toEqual(['CmsParagraph', 'LedgerAccount', 'User'])
        // The key is on the image, so the license's table is read and not written.
        expect(tablesOf('Image', 'update', { where: { id: 1 }, data: { license: { connect: { id: 2 } } } }))
            .toEqual({ read: ['Image', 'License'], written: ['Image'] })
    })

    const image = { name: 'a', alt: 'a', type: 'RASTER', extOriginal: 'png', collection: { connect: { id: 1 } } }
    const newFile = { create: { name: 'a', purpose: 'ORIGINAL_IMAGE', location: 'VOLUME' } }
    test.each<[string, string, string, object, { read: string[], written: string[] }]>([
        ['a nested update of one, and what is nested in it', 'User', 'update', {
            data: { image: { update: { license: { update: { name: 'a' } } } } },
        }, { read: ['Image', 'License', 'User'], written: ['Image', 'License', 'User'] }],
        ['a nested update of one of many, its filter and what is nested in it', 'Event', 'update', {
            data: { variants: { update: {
                where: { id: 1, waitingListRegistrations: { some: {} } },
                data: { quotas: { update: { where: { id: 1 }, data: { places: 1 } } } },
            } } },
        }, {
            read: ['Event', 'EventQuota', 'EventRegistration', 'EventVariant'],
            written: ['Event', 'EventQuota', 'EventVariant'],
        }],
        ['a nested updateMany', 'User', 'update', {
            data: { omegaQuote: { updateMany: { where: { author: 'a' }, data: { quote: 'a' } } } },
        }, { read: ['OmegaQuote', 'User'], written: ['OmegaQuote', 'User'] }],
        ['a nested upsert, and what is nested in its create and in its update', 'User', 'update', {
            data: { image: { upsert: {
                create: { ...image, originalFile: newFile },
                update: { license: { update: { name: 'a' } } },
            } } },
        }, {
            read: ['Image', 'ImageCollection', 'License', 'StoreFile', 'User'],
            written: ['Image', 'License', 'StoreFile', 'User'],
        }],
        ['a nested connectOrCreate, its filter, its link and what is nested in its create', 'User', 'update', {
            data: { flairs: { connectOrCreate: {
                where: { id: 1, image: { license: { name: 'a' } } },
                create: { name: 'a', rank: 1, image: { create: { ...image, originalFile: newFile } } },
            } } },
        }, {
            read: ['Flair', 'Image', 'ImageCollection', 'License', 'StoreFile', 'User', '_userFlairs'],
            written: ['Flair', 'Image', 'StoreFile', 'User', '_userFlairs'],
        }],
        ['a nested createMany', 'User', 'update', {
            data: { omegaQuote: { createMany: { data: [{ author: 'a', quote: 'a' }] } } },
        }, { read: ['OmegaQuote', 'User'], written: ['OmegaQuote', 'User'] }],
        ['a nested delete of one', 'User', 'update', {
            data: { credentials: { delete: true } },
        }, { read: ['Credentials', 'User'], written: ['Credentials', 'User'] }],
        ['a link that writes the other table, which holds a key others refer to', 'ApplicationPeriod', 'update', {
            data: { committeesParticipating: { connect: { id: 1 } } },
        }, {
            read: ['ApplicationPeriod', 'CommitteeParticipationInApplicationPeriod'],
            written: ['Application', 'ApplicationPeriod', 'CommitteeParticipationInApplicationPeriod'],
        }],
        ['the create and the update of an upsert', 'User', 'upsert', {
            create: { username: 'a', email: 'a', bioParagraph: { create: {} }, ledgerAccount: { connect: { id: 1 } } },
            update: { credentials: { update: { passwordHash: 'a' } } },
        }, {
            read: ['CmsParagraph', 'Credentials', 'LedgerAccount', 'User'],
            written: ['CmsParagraph', 'Credentials', 'User'],
        }],
        ['_count: true, which counts the relations to many alone', 'Flair', 'findMany', {
            include: { _count: true },
        }, { read: ['Flair', 'User', '_userFlairs'], written: [] }],
        ['a relation to one filtered straight away', 'OmegaQuote', 'findMany', {
            where: { userPoster: { image: { alt: 'a' } } },
        }, { read: ['Image', 'OmegaQuote', 'User'], written: [] }],
    ])('%s', (_, model, operation, args, tables) => {
        expect(tablesOf(model, operation, args)).toEqual(tables)
    })

    test('what the database does on delete and on a change of a key', () => {
        const deleted = tablesOf('User', 'delete', { where: { id: 1 } }).written
        expect(deleted).toEqual(expect.arrayContaining([
            'User', 'Credentials', 'Membership', 'EventRegistration', '_userFlairs',
        ]))
        // A user's events are kept, with `createdById` set null.
        expect(deleted).toContain('Event')
        expect(tablesOf('MailAddress', 'update', { where: { address: 'a' }, data: { address: 'b' } }).written)
            .toEqual(['MailAddress', 'MailAlias', 'User'])
        const ordinary = { where: { address: 'a' }, data: { forwardsToPrivateEmail: true } }
        expect(tablesOf('MailAddress', 'update', ordinary).written).toEqual(['MailAddress'])
    })

    test('raw SQL and an operation it does not know are unknown', () => {
        expect(tablesOf(undefined, '$queryRaw', {})).toEqual({ read: 'unknown', written: [] })
        expect(tablesOf(undefined, '$executeRawUnsafe', {})).toEqual({ read: 'unknown', written: 'unknown' })
        expect(tablesOf('User', 'findManyByMagic', {})).toEqual({ read: 'unknown', written: 'unknown' })
    })
})

describe('the table map', () => {
    const line = (key: ForeignKey) => [
        `${key.from}(${key.columns.join(',')}) -> ${key.to}(${key.referenced.join(',')})`,
        `on delete ${key.onDelete} on update ${key.onUpdate}`,
    ].join(' ')

    test('says of every foreign key what the database says', async () => {
        const inDatabase = await foreignKeysOfDatabase()
        const relations = Object.values(tableMap).flatMap(model => (
            Object.values(model.relations).map(relation => ({ from: model.table, relation }))
        ))
        const joinTables = new Set(relations.flatMap(({ relation }) => (
            relation.kind === 'manyToMany' ? [relation.joinTable] : []
        )))
        const ofMap = relations.flatMap(({ from, relation }) => (
            relation.kind === 'key' && relation.keyOn === 'this' ? [line({
                from,
                to: relation.table,
                columns: relation.keyColumns,
                referenced: relation.referencedColumns,
                onDelete: relation.onDelete,
                onUpdate: relation.onUpdate,
            })] : []
        ))

        expect(ofMap.sort()).toEqual(inDatabase.filter(key => !joinTables.has(key.from)).map(line).sort())
        expect(ofMap.length).toBeGreaterThan(150)

        // A join table refers to its two models and follows both on delete and on update.
        const ofJoinTables = inDatabase.filter(key => joinTables.has(key.from))
        expect(ofJoinTables).toHaveLength(joinTables.size * 2)
        expect(ofJoinTables.every(key => key.onDelete === 'Cascade' && key.onUpdate === 'Cascade')).toBe(true)
    })
})

describe('what the database writes by itself is what its own foreign keys lead to', () => {
    const models = Object.entries(tableMap)
    let foreignKeys: ForeignKey[] = []

    beforeAll(async () => {
        foreignKeys = await foreignKeysOfDatabase()
    })

    test('on a delete of each model', () => {
        const named = models.map(([model]) => [model, tablesOf(model, 'delete', {}).written])
        expect(named).toEqual(models.map(([model, { table }]) => (
            [model, writtenFrom(foreignKeys, { table, changed: 'row' })]
        )))
    })

    test('on a nested delete through each relation', () => {
        const relations = models.flatMap(([model, { table, relations: ofModel }]) => (
            Object.entries(ofModel).map(([name, relation]) => ({ model, table, name, relation }))
        ))
        const named = relations.map(({ model, name }) => (
            [model, name, tablesOf(model, 'update', { data: { [name]: { deleteMany: {} } } }).written]
        ))
        expect(named).toEqual(relations.map(({ model, table, name, relation }) => {
            const ofDelete = writtenFrom(foreignKeys, { table: relation.table, changed: 'row' })
            return [model, name, sorted(new Set([table, ...ofDelete]))]
        }))
    })

    test('on a change of each column a foreign key refers to', () => {
        const columns = models.flatMap(([model, { table }]) => {
            const referenced = foreignKeys.filter(key => key.to === table).flatMap(key => key.referenced)
            return Array.from(new Set(referenced), column => ({ model, table, column }))
        })
        expect(columns.length).toBeGreaterThan(50)
        const named = columns.map(({ model, column }) => (
            [model, column, tablesOf(model, 'updateMany', { data: { [column]: 1 } }).written]
        ))
        expect(named).toEqual(columns.map(({ model, table, column }) => (
            [model, column, writtenFrom(foreignKeys, { table, changed: [column] })]
        )))
    })
})

describe('the check of the tables of a query', () => {
    test('finds the tables a statement reads and writes', () => {
        const upsert = 'INSERT INTO "public"."License" ("name") VALUES ($1) ON CONFLICT ("name") DO UPDATE SET "link" = $2'
        expect(Array.from(tablesOfSql(upsert).written)).toEqual(['License'])
        expect(Array.from(tablesOfSql('SELECT id FROM "User" WHERE id = $1 FOR UPDATE').written)).toEqual([])
        for (const lock of ['UPDATE SKIP LOCKED', 'UPDATE NOWAIT', 'UPDATE OF u', 'NO KEY UPDATE SKIP LOCKED']) {
            expect(Array.from(tablesOfSql(`SELECT id FROM "User" u FOR ${lock}`).written)).toEqual([])
        }
        expect(Array.from(tablesOfSql('UPDATE "Payment" AS p SET x = 1 FROM "LedgerTransaction" AS t').read).sort())
            .toEqual(['LedgerTransaction', 'Payment'])
    })
})

describe('the watcher on the client', () => {
    test('a read is told the tables of every call awaited in it, and not those of a read beside it', async () => {
        const read = watchTablesRead(async () => {
            const [users] = await Promise.all([
                prisma.user.count(),
                prisma.committee.findMany({ take: 1 }),
            ])
            await flairOperations.readAll.internalCall({})
            return users
        })
        const beside = watchTablesRead(async () => await prisma.omegaQuote.count())
        await Promise.all([read.result, beside.result])

        expect(sorted(read.seen.tables)).toEqual(expect.arrayContaining(['Committee', 'Flair', 'Image', 'User']))
        expect(sorted(read.seen.tables)).not.toContain('OmegaQuote')
        expect(sorted(beside.seen.tables)).toEqual(['OmegaQuote'])
    })

    test('a read that throws has read its tables all the same', async () => {
        const read = watchTablesRead(async () => (
            await prisma.user.findUniqueOrThrow({ where: { id: -1 }, include: { image: true } })
        ))
        await expect(read.result).rejects.toThrow()
        expect(sorted(read.seen.tables)).toEqual(['Image', 'User'])
    })

    test('raw SQL makes the tables of a read unknown, also in a transaction, whatever it reads after', async () => {
        const raw = watchTablesRead(async () => await prisma.$transaction(async tx => {
            await tx.$queryRaw`SELECT count(*) FROM "User"`
            return await tx.user.count()
        }))
        await raw.result
        expect(raw.seen.tables).toBe('unknown')
    })

    test('a write is told when it is done, and one in a transaction when the transaction has ended', async () => {
        const told: (string[] | 'unknown')[] = []
        const stop = onTablesWritten(tables => told.push(sorted(tables)))
        const license = await prisma.license.create({ data: { name: 'Watched', link: 'https://watched.test' } })
        expect(told).toEqual([['License']])
        // An image refers to its license by name and link, so the database may write the images too.
        const moveTo = (link: string) => ({ where: { id: license.id }, data: { link } })

        await prisma.$transaction(async tx => {
            await tx.license.update(moveTo('https://watched.test/in-a-transaction'))
            await tx.$transaction(async nested => {
                await nested.flair.updateMany({ where: { id: -1 }, data: { name: 'none' } })
            })
            expect(told).toHaveLength(1)
        })
        expect(told.slice(1)).toEqual([['Flair', 'Image', 'License']])

        await prisma.$transaction([prisma.license.count(), prisma.license.update(moveTo('https://watched.test'))])
        expect(told.slice(2)).toEqual([['Image', 'License']])

        await expect(prisma.$transaction(async tx => {
            await tx.license.delete({ where: { id: license.id } })
            throw new Error('rolled back')
        })).rejects.toThrow('rolled back')
        expect(told.slice(3)).toEqual([['Image', 'License']])

        await prisma.$executeRaw`SELECT 1`
        expect(told.slice(4)).toEqual(['unknown'])
        stop()
    })

    test('a write is told after it is done, so a read begun when it is told reads what was written', async () => {
        const { id } = await prisma.license.create({ data: { name: 'Told', link: 'https://told.test' } })
        const linksReadWhenTold: Promise<string>[] = []
        const stop = onTablesWritten(() => {
            linksReadWhenTold.push((async () => (await prisma.license.findUniqueOrThrow({ where: { id } })).link)())
        })

        await prisma.license.update({ where: { id }, data: { link: 'https://told.test/written' } })
        stop()

        expect(await Promise.all(linksReadWhenTold)).toEqual(['https://told.test/written'])
    })

    test.each([
        ['a write', () => writeNoQuote(prisma)],
        ['a transaction', () => prisma.$transaction(tx => writeNoQuote(tx))],
    ])('%s is done for its caller once what its listeners return has settled', async (_, write) => {
        const { promise: told, resolve: tell } = Promise.withResolvers<void>()
        const { promise: toldOf, resolve: hear } = Promise.withResolvers<void>()
        const isDone = jest.fn()
        const stop = onTablesWritten(() => {
            hear()
            return told
        })

        const written = write().then(isDone)
        await toldOf
        await new Promise(resolve => setImmediate(resolve))
        expect(isDone).not.toHaveBeenCalled()
        tell()
        await written
        stop()

        expect(isDone).toHaveBeenCalledTimes(1)
    })

    test('a transaction opened on the client inside another is told when it ends, and with the outer one', async () => {
        const told: (string[] | 'unknown')[] = []
        const stop = onTablesWritten(tables => told.push(sorted(tables)))

        await prisma.$transaction(async tx => {
            await tx.flair.updateMany({ where: { id: -1 }, data: { name: 'none' } })
            await prisma.$transaction(async other => {
                await other.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })
            })
            expect(told).toEqual([['OmegaQuote']])
        })

        expect(told).toEqual([['OmegaQuote'], ['Flair', 'OmegaQuote']])
        stop()
    })

    test('a write a transaction set off and left running is told when it is done', async () => {
        const told: (string[] | 'unknown')[] = []
        const stop = onTablesWritten(tables => told.push(sorted(tables)))
        const { promise: ended, resolve: end } = Promise.withResolvers<void>()
        let late: Promise<unknown> = Promise.resolve()

        await prisma.$transaction(async tx => {
            await tx.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })
            late = ended.then(async () => await prisma.flair.updateMany({ where: { id: -1 }, data: { name: 'none' } }))
        })
        end()
        await late

        expect(told).toEqual([['OmegaQuote'], ['Flair']])
        stop()
    })

    test('is one for the process, also in a copy of the module, as each runtime of a production build has', async () => {
        jest.resetModules()
        const copy = await import('@/prisma/tableWatch/watch')
        const { prisma: clientOfTheCopy } = await import('@/prisma-pn-client-instance')
        expect(copy.watchTablesRead).not.toBe(watchTablesRead)
        expect(clientOfTheCopy).toBe(prisma)

        const told: (string[] | 'unknown')[] = []
        const stop = copy.onTablesWritten(tables => told.push(sorted(tables)))
        const read = copy.watchTablesRead(async () => await prisma.omegaQuote.count())
        await read.result
        await prisma.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })
        stop()

        expect(sorted(read.seen.tables)).toEqual(['OmegaQuote'])
        expect(told).toEqual([['OmegaQuote']])
    })

    test('has one transaction in force for the process, also for a client watched by a copy of the module', async () => {
        jest.resetModules()
        const copy = await import('@/prisma/tableWatch/watch')
        const watchedByTheCopy = prisma.$extends(copy.tableWatch)
        const told: (string[] | 'unknown')[] = []
        const stop = onTablesWritten(tables => told.push(sorted(tables)))

        await prisma.$transaction(async () => {
            await watchedByTheCopy.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })
            expect(told).toEqual([])
        })
        stop()

        expect(told).toEqual([['OmegaQuote']])
    })

    test('hears the client each copy of the module makes for itself in production', async () => {
        const nodeEnv = jest.replaceProperty(process.env, 'NODE_ENV', 'production')
        Reflect.deleteProperty(globalThis, 'prisma')
        // The query compiler does not load twice in jest, so the copies make their clients of the one class.
        const clientOfACopy = async () => {
            jest.resetModules()
            jest.doMock('../../generated/pn-prisma/client', () => generatedClient)
            return (await import('@/prisma-pn-client-instance')).prisma
        }
        const clients = [await clientOfACopy(), await clientOfACopy()]
        nodeEnv.restore()
        Reflect.set(globalThis, 'prisma', prisma)
        expect(clients[0]).not.toBe(clients[1])

        for (const client of clients) {
            const told: (string[] | 'unknown')[] = []
            const stop = onTablesWritten(tables => told.push(sorted(tables)))
            const read = watchTablesRead(async () => await client.omegaQuote.count())
            await read.result
            await client.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })
            await client.$transaction(tx => tx.flair.updateMany({ where: { id: -1 }, data: { rank: 1 } }))
            stop()
            await client.$disconnect()

            expect(sorted(read.seen.tables)).toEqual(['OmegaQuote'])
            expect(told).toEqual([['OmegaQuote'], ['Flair']])
        }
    })
})

type ForeignKey = {
    from: string, to: string, columns: string[], referenced: string[], onDelete: string, onUpdate: string
}

async function foreignKeysOfDatabase() {
    return await prisma.$queryRaw<ForeignKey[]>`
        WITH actions(code, action) AS (VALUES
            ('a', 'NoAction'), ('r', 'Restrict'), ('c', 'Cascade'), ('n', 'SetNull'), ('d', 'SetDefault')
        )
        SELECT f.relname AS "from", t.relname AS "to",
            (SELECT action FROM actions WHERE code = c.confdeltype::text) AS "onDelete",
            (SELECT action FROM actions WHERE code = c.confupdtype::text) AS "onUpdate",
            (SELECT array_agg(a.attname::text ORDER BY k.i) FROM unnest(c.conkey) WITH ORDINALITY k(n, i)
                JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.n) AS columns,
            (SELECT array_agg(a.attname::text ORDER BY k.i) FROM unnest(c.confkey) WITH ORDINALITY k(n, i)
                JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.n) AS referenced
        FROM pg_constraint c
        JOIN pg_class f ON f.oid = c.conrelid
        JOIN pg_class t ON t.oid = c.confrelid
        JOIN pg_namespace s ON s.oid = c.connamespace
        WHERE c.contype = 'f' AND s.nspname = current_schema()
    `
}

/** The tables written when a row of a table is deleted, or some of its columns are changed, the table itself too. */
function writtenFrom(foreignKeys: ForeignKey[], first: { table: string, changed: 'row' | string[] }) {
    const changes = [first]
    const met = new Set([JSON.stringify(first)])
    // What a change sets off is added while the changes are gone through, so it is followed too.
    for (const { table, changed } of changes) {
        for (const key of foreignKeys.filter(({ to }) => to === table)) {
            if (changed !== 'row' && !key.referenced.some(column => changed.includes(column))) continue
            const action = changed === 'row' ? key.onDelete : key.onUpdate
            if (action === 'NoAction' || action === 'Restrict') continue
            const isDeletedToo = changed === 'row' && action === 'Cascade'
            const setOff: typeof first = { table: key.from, changed: isDeletedToo ? 'row' : key.columns }
            if (met.has(JSON.stringify(setOff))) continue
            met.add(JSON.stringify(setOff))
            changes.push(setOff)
        }
    }
    return Array.from(new Set(changes.map(({ table }) => table))).sort()
}

function writeNoQuote(client: Prisma.TransactionClient) {
    return client.omegaQuote.updateMany({ where: { id: -1 }, data: { quote: 'none' } })
}
